import "server-only";

/**
 * Sliding-window rate limiter.
 *
 * In production (Vercel serverless, multi-instance) we use Upstash Redis via
 * `@upstash/ratelimit` so every lambda shares counters. When the Upstash env
 * vars are missing we fall back to an in-memory limiter so local dev keeps
 * working without a Redis — that fallback is single-process only.
 */

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
}

interface Bucket {
  hits: number[];
}

export class SlidingWindowLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private lastSweep = Date.now();

  constructor(private readonly opts: RateLimiterOptions) {}

  check(key: string, now: number = Date.now()): RateLimitResult {
    this.maybeSweep(now);

    const windowStart = now - this.opts.windowMs;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { hits: [] };
      this.buckets.set(key, bucket);
    }

    while (bucket.hits.length > 0 && bucket.hits[0] < windowStart) {
      bucket.hits.shift();
    }

    if (bucket.hits.length >= this.opts.max) {
      const oldest = bucket.hits[0];
      const retryAfterMs = Math.max(oldest + this.opts.windowMs - now, 1000);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    bucket.hits.push(now);
    return {
      allowed: true,
      remaining: this.opts.max - bucket.hits.length,
      retryAfterSeconds: 0,
    };
  }

  private maybeSweep(now: number): void {
    if (now - this.lastSweep < this.opts.windowMs) return;
    this.lastSweep = now;
    const staleBefore = now - this.opts.windowMs * 10;
    for (const [key, bucket] of this.buckets) {
      const last = bucket.hits[bucket.hits.length - 1] ?? 0;
      if (last < staleBefore) this.buckets.delete(key);
    }
  }
}

interface Limiter {
  check(key: string, now?: number): Promise<RateLimitResult> | RateLimitResult;
}

interface LimiterStore {
  perIp: Limiter;
  perShop: Limiter;
}

const PER_IP_OPTS: RateLimiterOptions = { windowMs: 10_000, max: 100 };
const PER_SHOP_OPTS: RateLimiterOptions = { windowMs: 10_000, max: 300 };

function upstashConfigured(): boolean {
  return (
    !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

class UpstashLimiter implements Limiter {
  private readonly rl: Ratelimit;
  private readonly windowSeconds: number;
  private readonly max: number;

  constructor(redis: Redis, opts: RateLimiterOptions, prefix: string) {
    this.windowSeconds = Math.max(1, Math.round(opts.windowMs / 1000));
    this.max = opts.max;
    this.rl = new Ratelimit({
      redis,
      // Sliding-window algo matches the semantics of the in-memory limiter.
      limiter: Ratelimit.slidingWindow(opts.max, `${this.windowSeconds} s`),
      prefix,
      analytics: false,
    });
  }

  async check(key: string): Promise<RateLimitResult> {
    const res = await this.rl.limit(key);
    const retryAfterMs = Math.max(res.reset - Date.now(), res.success ? 0 : 1000);
    return {
      allowed: res.success,
      remaining: Math.max(0, res.remaining),
      retryAfterSeconds: res.success ? 0 : Math.ceil(retryAfterMs / 1000),
    };
  }
}

function buildStore(): LimiterStore {
  if (upstashConfigured()) {
    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
    return {
      perIp: new UpstashLimiter(redis, PER_IP_OPTS, "wh:ip"),
      perShop: new UpstashLimiter(redis, PER_SHOP_OPTS, "wh:shop"),
    };
  }
  console.warn(
    "[webhook] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not set — using in-memory rate limiter (single-process only).",
  );
  return {
    perIp: new SlidingWindowLimiter(PER_IP_OPTS),
    perShop: new SlidingWindowLimiter(PER_SHOP_OPTS),
  };
}

const globalForLimiters = globalThis as unknown as { __webhookLimiters?: LimiterStore };
const store: LimiterStore = (globalForLimiters.__webhookLimiters ??= buildStore());

export const perIpLimiter = store.perIp;
export const perShopLimiter = store.perShop;

/**
 * Best-effort client IP for a Next.js request. `req.ip` is populated on Vercel
 * and some hosts; otherwise we fall back to the first entry of
 * `x-forwarded-for`. Returns "unknown" so the limiter still has a stable key.
 */
export function clientIpFrom(req: Request): string {
  const direct = (req as Request & { ip?: string | null }).ip;
  if (direct) return direct;

  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim();

  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();

  return "unknown";
}
