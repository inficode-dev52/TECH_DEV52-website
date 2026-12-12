export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_DURATION_MS = 3 * 60 * 60 * 1000;

export interface LockDecision {
  locked: boolean;
  until: number | null;
  attemptsRemaining: number;
}

export function evaluateEntry(
  count: number,
  lockedUntil: number | null | undefined,
  now: number
): LockDecision {
  if (lockedUntil && lockedUntil > now) {
    return { locked: true, until: lockedUntil, attemptsRemaining: 0 };
  }
  return { locked: false, until: null, attemptsRemaining: Math.max(0, MAX_FAILED_ATTEMPTS - count) };
}

export function nextAfterFailure(count: number, now: number): { count: number; lockedUntil: number | null } {
  const nextCount = count + 1;
  return {
    count: nextCount,
    lockedUntil: nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCK_DURATION_MS : null
  };
}
