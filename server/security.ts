import type { NextFunction, Request, Response } from 'express';
import { CSRF_COOKIE, CSRF_HEADER, IS_PROD } from './config';
import { run } from './db';
import { HttpError, nowIso, safeJsonStringify, uid } from './util';

export function clientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim().slice(0, 80);
  }
  return (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 80);
}

export function requestProto(req: Request): string {
  const forwarded = req.headers['x-forwarded-proto'];
  if (typeof forwarded === 'string' && forwarded.length > 0) return forwarded.split(',')[0].trim();
  return req.protocol;
}

export function isSecureRequest(req: Request): boolean {
  return requestProto(req) === 'https';
}

const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "font-src 'self' data:",
  "connect-src 'self'",
  "form-action 'self'",
  "manifest-src 'self'",
].join('; ');

export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  next();
}

/** Rejects cross-site state-changing requests. Cookie-less API clients (curl/tests) pass. */
export function originGuard(req: Request, _res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || origin.length === 0 || origin === 'null') return next();
  let originHost = '';
  try {
    originHost = new URL(origin).host;
  } catch {
    return next(new HttpError(403, 'bad_origin', 'Request origin is not allowed.', 'അഭ്യർത്ഥനയുടെ ഉറവിടം അനുവദനീയമല്ല.'));
  }
  const headerHost = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host || '';
  const expectedHosts = new Set(headerHost.split(',').map((h) => h.trim()).filter(Boolean));
  if (expectedHosts.size === 0 || !expectedHosts.has(originHost)) {
    return next(
      new HttpError(403, 'bad_origin', 'Cross-site request blocked.', 'ക്രോസ്-സൈറ്റ് അഭ്യർത്ഥന തടഞ്ഞു.'),
    );
  }
  next();
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitOptions {
  name: string;
  limit: number;
  windowMs: number;
  key?: (req: Request) => string;
}

export function rateLimit(options: RateLimitOptions) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const identity = options.key ? options.key(req) : clientIp(req);
    const key = `${options.name}:${identity}`;
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      return next();
    }
    bucket.count += 1;
    if (bucket.count > options.limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return next(
        new HttpError(
          429,
          'rate_limited',
          `Too many requests. Please try again in ${retryAfter} seconds.`,
          `വളരെയധികം അഭ്യർത്ഥനകൾ. ${retryAfter} സെക്കൻഡിന് ശേഷം വീണ്ടും ശ്രമിക്കുക.`,
        ),
      );
    }
    next();
  };
}

export function userRateLimit(options: Omit<RateLimitOptions, 'key'>) {
  return rateLimit({
    ...options,
    key: (req) => req.user?.id || clientIp(req),
  });
}

export function resetRateLimits(): void {
  buckets.clear();
}

const sweeper = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 60_000);
sweeper.unref?.();

export interface AuditInput {
  actorId?: string | null;
  actorEmail?: string;
  action: string;
  targetType?: string;
  targetId?: string | null;
  meta?: unknown;
  ip?: string;
}

export async function audit(input: AuditInput): Promise<void> {
  try {
    await run(
      `INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, meta, ip, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uid(),
        input.actorId ?? null,
        input.actorEmail ?? '',
        input.action,
        input.targetType ?? '',
        input.targetId ?? '',
        safeJsonStringify(input.meta ?? {}),
        input.ip ?? '',
        nowIso(),
      ],
    );
  } catch (error) {
    console.error('[audit] failed to record entry', (error as Error).message);
  }
}

/** CSRF token helpers for the double-submit cookie pattern. */
export function readCsrfCookie(req: Request): string {
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies ?? {};
  return cookies[CSRF_COOKIE] ?? '';
}

export function readCsrfHeader(req: Request): string {
  const value = req.headers[CSRF_HEADER];
  return typeof value === 'string' ? value : '';
}
