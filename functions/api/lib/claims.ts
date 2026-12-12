export interface AccountClaims {
  [key: string]: unknown;
}

export function parseCustomAttributes(raw: unknown): AccountClaims {
  if (typeof raw !== "string" || raw.length === 0) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as AccountClaims) : {};
  } catch {
    return {};
  }
}

export function applySuspension(claims: AccountClaims, suspended: boolean): AccountClaims {
  const next: AccountClaims = { ...claims };
  if (suspended) {
    next.suspended = true;
  } else {
    delete next.suspended;
  }
  return next;
}

export function staffRole(claims: AccountClaims): string | null {
  if (claims.admin !== true) return null;
  return typeof claims.role === "string" ? claims.role : null;
}

export function claimsSuspended(claims: AccountClaims): boolean {
  return claims.suspended === true;
}
