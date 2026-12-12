interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number | null;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): RateLimitResult {
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => t > now - windowMs);
  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0];
    buckets.set(key, bucket);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
  }
  bucket.hits.push(now);
  buckets.set(key, bucket);
  if (buckets.size > 10_000) {
    for (const [k, b] of buckets) {
      if (b.hits.every((t) => t <= now - windowMs)) buckets.delete(k);
    }
  }
  return { allowed: true, retryAfterSeconds: null };
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

export interface RateLimitStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, expirationTtlSeconds: number): Promise<void>;
}

export interface KvRateLimitResult extends RateLimitResult {
  store: "kv" | "memory";
}

export function windowCounter(key: string, windowMs: number, now: number): { windowKey: string; ttlSeconds: number } {
  const windowIndex = Math.floor(now / windowMs);
  const windowKey = `${key}:${windowIndex}`;
  const windowEnd = (windowIndex + 1) * windowMs;
  return { windowKey, ttlSeconds: Math.max(60, Math.ceil((windowEnd - now) / 1000) + 60) };
}

export async function checkKvRateLimit(
  store: RateLimitStore | null,
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): Promise<KvRateLimitResult> {
  if (!store) {
    return { ...checkRateLimit(key, limit, windowMs, now), store: "memory" };
  }
  const { windowKey, ttlSeconds } = windowCounter(key, windowMs, now);
  let current = 0;
  try {
    const raw = await store.get(windowKey);
    current = raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    return { ...checkRateLimit(key, limit, windowMs, now), store: "memory" };
  }
  if (current >= limit) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((windowEnd(windowMs, now) - now) / 1000)), store: "kv" };
  }
  try {
    await store.put(windowKey, String(current + 1), ttlSeconds);
  } catch {
    return { allowed: true, retryAfterSeconds: null, store: "kv" };
  }
  return { allowed: true, retryAfterSeconds: null, store: "kv" };
}

function windowEnd(windowMs: number, now: number): number {
  return (Math.floor(now / windowMs) + 1) * windowMs;
}

type KvLike = { get(key: string, type?: string): Promise<string | null>; put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> };

export function enforceRateLimit(
  env: { RATE_LIMIT_KV?: KvLike },
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): Promise<KvRateLimitResult> {
  const store: RateLimitStore | null = env.RATE_LIMIT_KV
    ? {
        get: (k) => env.RATE_LIMIT_KV!.get(k, "text"),
        put: (k, v, ttl) => env.RATE_LIMIT_KV!.put(k, v, { expirationTtl: ttl })
      }
    : null;
  return checkKvRateLimit(store, key, limit, windowMs, now);
}
