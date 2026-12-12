import { rdbDelete, rdbGetWithEtag, rdbSetIfMatch } from "./firebase";
import { sha256Hex } from "./http";
import { evaluateEntry, nextAfterFailure } from "../../../src/lib/lockoutPolicy";
import type { Env } from "../../env";

interface IpEntry {
  count: number;
  updatedAt: number;
  lockedUntil?: number;
}

interface ProtectionRecord {
  ips?: Record<string, IpEntry>;
}

export interface LockState {
  locked: boolean;
  until: number | null;
  attemptsRemaining: number | null;
}

const CAS_ATTEMPTS = 5;

async function loadEntry(env: Env, email: string, ipHash: string): Promise<IpEntry | null> {
  const accountHash = await sha256Hex(email.trim().toLowerCase());
  const record = (await rdbGetWithEtag(env, `loginProtection/${accountHash}`).then((r) => r.value)) as ProtectionRecord | null;
  return record?.ips?.[ipHash] ?? null;
}

export async function getLockState(env: Env, email: string, ipHash: string): Promise<LockState> {
  const entry = await loadEntry(env, email, ipHash);
  const decision = evaluateEntry(entry?.count ?? 0, entry?.lockedUntil ?? null, Date.now());
  return { ...decision, attemptsRemaining: decision.locked ? 0 : decision.attemptsRemaining };
}

export async function isLocked(env: Env, email: string, ipHash: string): Promise<boolean> {
  const entry = await loadEntry(env, email, ipHash);
  return evaluateEntry(entry?.count ?? 0, entry?.lockedUntil ?? null, Date.now()).locked;
}

export async function registerFailure(env: Env, email: string, ipHash: string): Promise<LockState> {
  const accountHash = await sha256Hex(email.trim().toLowerCase());
  const path = `loginProtection/${accountHash}/ips/${ipHash}`;
  const now = Date.now();

  let lastKnown: IpEntry | null = null;
  for (let attempt = 0; attempt < CAS_ATTEMPTS; attempt++) {
    const { value, etag } = await rdbGetWithEtag(env, path);
    const entry = (value ?? null) as IpEntry | null;
    lastKnown = entry;
    const next = nextAfterFailure(entry?.count ?? 0, now);
    const nextEntry: IpEntry = {
      count: next.count,
      updatedAt: now,
      ...(next.lockedUntil ? { lockedUntil: next.lockedUntil } : {})
    };
    const { conflict } = await rdbSetIfMatch(env, path, nextEntry, etag);
    if (!conflict) {
      const decision = evaluateEntry(next.count, next.lockedUntil, now);
      return { ...decision, attemptsRemaining: decision.locked ? 0 : decision.attemptsRemaining };
    }
  }

  const decision = evaluateEntry(lastKnown?.count ?? 0, lastKnown?.lockedUntil ?? null, now);
  return { ...decision, attemptsRemaining: decision.locked ? 0 : decision.attemptsRemaining };
}

export async function clearOwnFailures(env: Env, email: string, ipHash: string): Promise<void> {
  const accountHash = await sha256Hex(email.trim().toLowerCase());
  await rdbDelete(env, `loginProtection/${accountHash}/ips/${ipHash}`).catch(() => undefined);
}
