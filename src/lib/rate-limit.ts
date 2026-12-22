import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

let redis: Redis | null = null;
const limiters = new Map<string, Ratelimit>();

function getRedis(): Redis {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    throw new Error('Shared API rate limiting is not configured.');
  }
  if (!redis) redis = new Redis({ url, token });
  return redis;
}

export async function checkSharedRateLimit(
  route: string,
  identifier: string,
  limit: number
): Promise<RateLimitDecision> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
    throw new Error(`Invalid shared rate-limit configuration for ${route}.`);
  }
  const key = `${route}:${limit}`;
  let limiter = limiters.get(key);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: getRedis(),
      limiter: Ratelimit.slidingWindow(limit, '60 s'),
      prefix: `codecity:${route}`,
    });
    limiters.set(key, limiter);
  }

  const result = await limiter.limit(identifier);
  return {
    allowed: result.success,
    retryAfterSeconds: Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
  };
}

export function getClientRateLimitKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || forwarded || 'unknown';
}
