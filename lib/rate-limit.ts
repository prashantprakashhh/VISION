type Bucket = { count: number; resetAt: number };

const globalStore = globalThis as typeof globalThis & { __visionRateLimits?: Map<string, Bucket> };
const buckets = globalStore.__visionRateLimits ?? new Map<string, Bucket>();
globalStore.__visionRateLimits = buckets;

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    const bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, bucket);
    return { allowed: true, remaining: limit - 1, resetAt: bucket.resetAt };
  }
  if (current.count >= limit) return { allowed: false, remaining: 0, resetAt: current.resetAt };
  current.count += 1;
  return { allowed: true, remaining: limit - current.count, resetAt: current.resetAt };
}
