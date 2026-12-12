import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimit } from "../../functions/api/lib/rateLimit";
import { applySuspension, parseCustomAttributes, staffRole } from "../../functions/api/lib/claims";

describe("rate limiter", () => {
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

describe("suspension claim handling", () => {
  it("preserves existing role claims when suspending", () => {
    const claims: Record<string, unknown> = { admin: true, role: "administrator" };
    const suspended = applySuspension(claims, true);
    expect(suspended.admin).toBe(true);
    expect(suspended.role).toBe("administrator");
    expect(suspended.suspended).toBe(true);
    expect(claims.suspended).toBeUndefined();
  });

  it("removes only the suspended flag on reactivation and keeps roles", () => {
    const claims = applySuspension({ admin: true, role: "support", suspended: true }, false);
    expect(claims).toEqual({ admin: true, role: "support" });
  });

  it("reports staff role only for real admin claims", () => {
    expect(staffRole({ admin: true, role: "owner" })).toBe("owner");
    expect(staffRole({ admin: true })).toBeNull();
    expect(staffRole({ role: "owner" })).toBeNull();
    expect(staffRole({ admin: false, role: "owner" })).toBeNull();
  });
});
