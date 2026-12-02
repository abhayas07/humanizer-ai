import { APP_LIMITS } from "@/lib/config/limits";

interface Bucket {
  timestamps: number[];
}

const WINDOW_MS = 60_000;
const globalBuckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Lightweight sliding-window burst rate limiter per client key (userId or IP).
 */
export function checkBurstRateLimit(
  key: string,
  maxPerMinute = APP_LIMITS.rateLimitPerMinute,
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - WINDOW_MS;

  const existing = globalBuckets.get(key) ?? { timestamps: [] };
  const recent = existing.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= maxPerMinute) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    globalBuckets.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  globalBuckets.set(key, { timestamps: recent });

  // Prevent unbounded memory growth across long-lived processes
  if (globalBuckets.size > 5000) {
    for (const [entryKey, bucket] of globalBuckets.entries()) {
      if (bucket.timestamps.every((ts) => ts <= cutoff)) {
        globalBuckets.delete(entryKey);
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxPerMinute - recent.length),
    retryAfterSeconds: 0,
  };
}
