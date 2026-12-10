import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { CSRF_COOKIE, CSRF_HEADER, SESSION_COOKIE, SESSION_SECRET, SESSION_TTL_DAYS } from './config';
import { one, run } from './db';
import { clientIp, isSecureRequest } from './security';
import { HttpError, daysFromNow, hoursFromNow, isExpired, nowIso, randomToken, uid } from './util';
import { ROLE_RANK, type AuthUser, type Role } from './types';

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64, maxmem: 64 * 1024 * 1024 };

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, SCRYPT.keylen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    maxmem: SCRYPT.maxmem,
  });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, n, r, p, saltHex, hashHex] = parts;
    const expected = Buffer.from(hashHex, 'hex');
    if (expected.length === 0) return false;
    const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: SCRYPT.maxmem,
    });
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/** Constant-time-ish dummy verification to reduce user enumeration through timing. */
export function burnPasswordTime(password: string): void {
  crypto.scryptSync(password, 'mj-cyber-ai-timing-salt', 32, { N: 16384, r: 8, p: 1, maxmem: SCRYPT.maxmem });
}

export function tokenHash(token: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(token).digest('hex');
}

function cookieOptions(req: Request, httpOnly: boolean) {
  return {
    httpOnly,
    sameSite: 'lax' as const,
    secure: isSecureRequest(req),
    path: '/',
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

function setSessionCookies(req: Request, res: Response, token: string, csrfToken: string): void {
  res.cookie(SESSION_COOKIE, token, cookieOptions(req, true));
  res.cookie(CSRF_COOKIE, csrfToken, cookieOptions(req, false));
}

export function clearSessionCookies(req: Request, res: Response): void {
  const base = { ...cookieOptions(req, true), maxAge: undefined };
  res.clearCookie(SESSION_COOKIE, base);
  res.clearCookie(CSRF_COOKIE, { ...base, httpOnly: false });
}

export async function createSession(userId: string, req: Request, res: Response): Promise<string> {
  const token = randomToken(32);
  const csrfToken = randomToken(24);
  await run(
    `INSERT INTO sessions (id, user_id, csrf_token, ip, user_agent, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      tokenHash(token),
      userId,
      csrfToken,
      clientIp(req),
      String(req.headers['user-agent'] ?? '').slice(0, 300),
      nowIso(),
      daysFromNow(SESSION_TTL_DAYS),
    ],
  );
  setSessionCookies(req, res, token, csrfToken);
  return csrfToken;
}

export async function revokeSession(sessionId: string): Promise<void> {
  await run(`UPDATE sessions SET revoked_at = ? WHERE id = ?`, [nowIso(), sessionId]);
}

export async function revokeUserSessions(userId: string): Promise<void> {
  await run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`, [nowIso(), userId]);
}

export async function attachUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const raw = req.cookies?.[SESSION_COOKIE];
    if (typeof raw !== 'string' || raw.length < 10) return next();
    const row = await one<Record<string, any>>(
      `SELECT s.id AS session_id, s.csrf_token, s.expires_at, s.revoked_at,
              u.id, u.email, u.name, u.role, u.status, u.email_verified, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`,
      [tokenHash(raw)],
    );
    if (!row) return next();
    if (row.revoked_at || isExpired(row.expires_at)) {
      await run(`UPDATE sessions SET revoked_at = ? WHERE id = ?`, [nowIso(), row.session_id]);
      return next();
    }
    if (row.status !== 'active') return next();
    req.user = {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name ?? ''),
      role: String(row.role) as Role,
      status: String(row.status),
      emailVerified: Number(row.email_verified) === 1,
      createdAt: String(row.created_at),
    };
    req.sessionId = String(row.session_id);
    req.csrfToken = String(row.csrf_token);
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    return next(
      new HttpError(401, 'unauthenticated', 'Please sign in to continue.', 'തുടരാൻ ദയവായി സൈൻ ഇൻ ചെയ്യുക.'),
    );
  }
  next();
}

export function roleAtLeast(role: Role, minimum: Role): boolean {
  return (ROLE_RANK[role] ?? 0) >= (ROLE_RANK[minimum] ?? 99);
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new HttpError(401, 'unauthenticated', 'Please sign in to continue.', 'തുടരാൻ ദയവായി സൈൻ ഇൻ ചെയ്യുക.'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new HttpError(
          403,
          'forbidden',
          'You do not have permission to perform this action.',
          'ഈ പ്രവർത്തനം ചെയ്യാനുള്ള അനുമതി നിങ്ങൾക്കില്ല.',
        ),
      );
    }
    next();
  };
}

/** Double-submit CSRF validation bound to the server-side session record. */
export function requireCsrf(req: Request, _res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (!req.user || !req.csrfToken) return next();
  const header = req.headers[CSRF_HEADER];
  const provided = typeof header === 'string' ? header : '';
  const expected = req.csrfToken;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(
      new HttpError(
        403,
        'csrf_failed',
        'Security token expired. Please refresh the page and try again.',
        'സുരക്ഷാ ടോക്കൺ കാലഹരണപ്പെട്ടു. പേജ് പുതുക്കി വീണ്ടും ശ്രമിക്കുക.',
      ),
    );
  }
  next();
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: string;
  emailVerified: boolean;
  createdAt: string;
}

export function publicUser(user: AuthUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };
}

export async function issueEmailToken(userId: string, kind: 'verify' | 'reset'): Promise<string> {
  const token = randomToken(32);
  await run(
    `INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [uid(), userId, kind, tokenHash(token), hoursFromNow(kind === 'reset' ? 2 : 24), nowIso()],
  );
  return token;
}

export async function consumeEmailToken(
  token: string,
  kind: 'verify' | 'reset',
): Promise<{ userId: string } | null> {
  if (typeof token !== 'string' || token.length < 20) return null;
  const row = await one<Record<string, any>>(
    `SELECT id, user_id, expires_at, used_at FROM auth_tokens WHERE token_hash = ? AND kind = ?`,
    [tokenHash(token), kind],
  );
  if (!row || row.used_at || isExpired(row.expires_at)) return null;
  await run(`UPDATE auth_tokens SET used_at = ? WHERE id = ?`, [nowIso(), row.id]);
  return { userId: String(row.user_id) };
}
