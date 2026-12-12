import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, checkKvRateLimit, resetRateLimit, type RateLimitStore } from "../../functions/api/lib/rateLimit";
import { applySuspension, claimsSuspended, parseCustomAttributes } from "../../functions/api/lib/claims";
import { canAssignRole, type AssignableRole } from "../../functions/api/lib/roles";

function decision(
  callerRole: string | null,
  targetCurrentRole: string | null,
  newRole: AssignableRole,
  self = false
) {
  return canAssignRole({
    callerRole,
    callerUid: "caller",
    targetUid: self ? "caller" : "target",
    targetCurrentRole,
    newRole
  });
}

describe("owner role policy", () => {
  it("lets an administrator manage non-owner staff roles", () => {
    expect(decision("administrator", null, "support").allowed).toBe(true);
    expect(decision("administrator", "support", "none").allowed).toBe(true);
    expect(decision("administrator", "content", "administrator").allowed).toBe(true);
  });

  it("never lets an administrator grant, revoke or transfer the owner role", () => {
    expect(decision("administrator", null, "owner").allowed).toBe(false);
    expect(decision("administrator", null, "owner").code).toBe("owner-only");
  });

  it("never lets an administrator change an existing owner's role", () => {
    expect(decision("administrator", "owner", "administrator").allowed).toBe(false);
    expect(decision("administrator", "owner", "none").allowed).toBe(false);
    expect(decision("administrator", "owner", "support").allowed).toBe(false);
  });

  it("lets an owner manage owner transfers and other roles", () => {
    expect(decision("owner", "owner", "administrator").allowed).toBe(true);
    expect(decision("owner", null, "owner").allowed).toBe(true);
    expect(decision("owner", "support", "none").allowed).toBe(true);
  });

  it("blocks an owner from demoting themselves, protecting the last owner", () => {
    expect(decision("owner", "owner", "administrator", true).allowed).toBe(false);
    expect(decision("owner", "owner", "none", true).code).toBe("self-demotion-guard");
    expect(decision("owner", "owner", "none", true).allowed).toBe(false);
  });
});

describe("suspension claim gate", () => {
  it("detects suspended claims", () => {
    expect(claimsSuspended({ suspended: true })).toBe(true);
    expect(claimsSuspended({})).toBe(false);
    expect(claimsSuspended({ suspended: false })).toBe(false);
    expect(claimsSuspended({ suspended: "true" })).toBe(false);
  });

  it("keeps role claims through suspension and clears the flag on reactivation", () => {
    const suspended = applySuspension({ admin: true, role: "administrator" }, true);
    expect(suspended.suspended).toBe(true);
    expect(suspended.admin).toBe(true);
    expect(applySuspension(suspended, false)).toEqual({ admin: true, role: "administrator" });
  });
});

describe("custom-claim parsing", () => {
  it("parses a valid customAttributes JSON string", () => {
    expect(parseCustomAttributes('{"admin":true,"role":"owner"}')).toEqual({ admin: true, role: "owner" });
  });

  it("returns an empty object for missing, invalid or non-object values", () => {
    expect(parseCustomAttributes(null)).toEqual({});
    expect(parseCustomAttributes(undefined)).toEqual({});
    expect(parseCustomAttributes("")).toEqual({});
    expect(parseCustomAttributes("not json")).toEqual({});
    expect(parseCustomAttributes('"string"')).toEqual({});
  });
});

describe("in-memory rate limiter", () => {
  const NOW = 1_700_000_000_000;

  beforeEach(() => {
    resetRateLimit("test:key");
  });

  it("allows requests up to the limit inside the window", () => {
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit("test:key", 5, 60_000, NOW + i * 100).allowed).toBe(true);
    }
    const blocked = checkRateLimit("test:key", 5, 60_000, NOW + 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("frees the window again once entries age out", () => {
    for (let i = 0; i < 3; i++) {
      checkRateLimit("test:window", 3, 60_000, NOW + i * 1000);
    }
    expect(checkRateLimit("test:window", 3, 60_000, NOW + 5000).allowed).toBe(false);
    expect(checkRateLimit("test:window", 3, 60_000, NOW + 60_500).allowed).toBe(true);
  });

  it("tracks keys independently", () => {
    checkRateLimit("test:a", 1, 60_000, NOW);
    expect(checkRateLimit("test:a", 1, 60_000, NOW + 1).allowed).toBe(false);
    expect(checkRateLimit("test:b", 1, 60_000, NOW + 1).allowed).toBe(true);
  });
});

describe("shared KV rate limiter", () => {
  const NOW = 1_700_000_000_000;

  function mockStore(): { store: RateLimitStore; data: Map<string, string> } {
    const data = new Map<string, string>();
    return {
      data,
      store: {
        get: async (key) => data.get(key) ?? null,
        put: async (key, value) => {
          data.set(key, value);
        }
      }
    };
  }

  it("counts requests in a fixed window shared across callers of the same store", async () => {
    const { store } = mockStore();
    const first = await checkKvRateLimit(store, "kv:key", 2, 60_000, NOW);
    expect(first.allowed).toBe(true);
    expect(first.store).toBe("kv");
    const second = await checkKvRateLimit(store, "kv:key", 2, 60_000, NOW);
    expect(second.allowed).toBe(true);
    const blocked = await checkKvRateLimit(store, "kv:key", 2, 60_000, NOW);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("starts a new window when the old one expires", async () => {
    const { store } = mockStore();
    await checkKvRateLimit(store, "kv:window", 1, 60_000, NOW);
    const blocked = await checkKvRateLimit(store, "kv:window", 1, 60_000, NOW + 1000);
    expect(blocked.allowed).toBe(false);
    const fresh = await checkKvRateLimit(store, "kv:window", 1, 60_000, NOW + 61_000);
    expect(fresh.allowed).toBe(true);
  });

  it("falls back to the in-memory limiter when no store is configured", async () => {
    const fallback = await checkKvRateLimit(null, "kv:fallback", 1, 60_000, NOW);
    expect(fallback.allowed).toBe(true);
    expect(fallback.store).toBe("memory");
    const blocked = await checkKvRateLimit(null, "kv:fallback", 1, 60_000, NOW + 1);
    expect(blocked.allowed).toBe(false);
  });

  it("fails open with an honest memory fallback when the store errors on read", async () => {
    const failing: RateLimitStore = {
      get: async () => {
        throw new Error("kv unavailable");
      },
      put: async () => undefined
    };
    const result = await checkKvRateLimit(failing, "kv:error", 1, 60_000, NOW);
    expect(result.allowed).toBe(true);
    expect(result.store).toBe("memory");
  });
});
