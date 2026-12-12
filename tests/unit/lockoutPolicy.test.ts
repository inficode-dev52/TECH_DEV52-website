import { describe, expect, it } from "vitest";
import { formatCountdown, describeDevice } from "../../src/lib/format";
import { evaluateEntry, nextAfterFailure, MAX_FAILED_ATTEMPTS, LOCK_DURATION_MS } from "../../src/lib/lockoutPolicy";

describe("formatCountdown", () => {
  it("formats hours, minutes and seconds", () => {
    expect(formatCountdown(3 * 3600 * 1000)).toBe("3h 0m 0s");
    expect(formatCountdown(2 * 60 * 1000 + 5_000)).toBe("2m 5s");
    expect(formatCountdown(0)).toBe("0s");
  });

  it("never returns negative values", () => {
    expect(formatCountdown(-1000)).toBe("0s");
  });
});

describe("describeDevice", () => {
  it("recognises common browsers and operating systems", () => {
    expect(describeDevice("Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36")).toBe("Chrome on Windows");
    expect(describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1")).toBe("Safari on iOS");
  });
});

describe("lockout policy", () => {
  const NOW = 1_700_000_000_000;

  it("locks after five consecutive failures for three hours", () => {
    expect(MAX_FAILED_ATTEMPTS).toBe(5);
    expect(LOCK_DURATION_MS).toBe(3 * 60 * 60 * 1000);

    let count = 0;
    let lockedUntil: number | null = null;
    for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) {
      const next = nextAfterFailure(count, NOW);
      count = next.count;
      lockedUntil = next.lockedUntil;
    }
    expect(count).toBe(5);
    expect(lockedUntil).toBe(NOW + LOCK_DURATION_MS);

    const state = evaluateEntry(count, lockedUntil, NOW + 1000);
    expect(state.locked).toBe(true);
    expect(state.attemptsRemaining).toBe(0);
  });

  it("keeps counting without locking before five failures", () => {
    const next = nextAfterFailure(3, NOW);
    expect(next.count).toBe(4);
    expect(next.lockedUntil).toBeNull();
    expect(evaluateEntry(4, null, NOW).attemptsRemaining).toBe(1);
  });

  it("releases the lock after expiry", () => {
    const lockedUntil = NOW + LOCK_DURATION_MS;
    const after = evaluateEntry(5, lockedUntil, lockedUntil + 1);
    expect(after.locked).toBe(false);
    expect(after.attemptsRemaining).toBe(0);
  });

  it("survives refreshes because state is external", () => {
    const lockedUntil = NOW + LOCK_DURATION_MS;
    const first = evaluateEntry(5, lockedUntil, NOW + 60_000);
    const second = evaluateEntry(5, lockedUntil, NOW + 120_000);
    expect(first.locked).toBe(true);
    expect(second.locked).toBe(true);
    expect(first.until).toBe(second.until);
  });
});
