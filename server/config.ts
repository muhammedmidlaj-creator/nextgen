import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function envStr(name: string, fallback = ''): string {
  const value = process.env[name];
  return typeof value === 'string' ? value.trim() : fallback;
}

export const NODE_ENV = envStr('NODE_ENV', 'development');
export const IS_PROD = NODE_ENV === 'production';
export const PORT = Number(envStr('PORT', '3000')) || 3000;
export const HOST = envStr('HOST', '0.0.0.0');
export const DATABASE_URL = envStr('DATABASE_URL');
export const DATA_DIR = path.resolve(envStr('DATA_DIR', 'data'));
export const APP_URL = envStr('APP_URL').replace(/\/+$/, '');

export const GEMINI_API_KEY = envStr('GEMINI_API_KEY');
export const AI_PROVIDER_DEFAULT = envStr('AI_PROVIDER', 'gemini').toLowerCase();
export const AI_MODEL_DEFAULT = envStr('AI_MODEL', 'gemini-2.5-flash');
export const AI_DAILY_LIMIT_DEFAULT = Number(envStr('AI_DAILY_LIMIT', '120')) || 120;

export const RESEND_API_KEY = envStr('RESEND_API_KEY');
export const EMAIL_FROM = envStr('EMAIL_FROM', 'MJ CYBER AI <onboarding@resend.dev>');
export const OWNER_EMAIL = envStr('OWNER_EMAIL').toLowerCase();

export const MAX_UPLOAD_BYTES = Number(envStr('MAX_UPLOAD_BYTES', '2000000')) || 2_000_000;
export const SESSION_TTL_DAYS = Number(envStr('SESSION_TTL_DAYS', '7')) || 7;
export const SESSION_COOKIE = 'mj_session';
export const CSRF_COOKIE = 'mj_csrf';
export const CSRF_HEADER = 'x-csrf-token';

/**
 * Session signing/derivation secret. A configured value always wins. Otherwise a random
 * secret is generated once and persisted in the data directory so sessions survive restarts.
 */
function loadSessionSecret(): string {
  const configured = envStr('SESSION_SECRET');
  if (configured.length >= 16) return configured;
  if (configured.length > 0) {
    console.warn('[config] SESSION_SECRET is too short (<16 chars); generating a stronger one.');
  }
  const file = path.join(DATA_DIR, '.session-secret');
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(file)) {
      const existing = fs.readFileSync(file, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(file, generated, { mode: 0o600 });
    return generated;
  } catch {
    console.warn('[config] Could not persist a session secret; using an in-memory secret.');
    return crypto.randomBytes(48).toString('hex');
  }
}

export const SESSION_SECRET = loadSessionSecret();

export const emailConfigured = (): boolean => RESEND_API_KEY.length > 0;
export const aiKeyPresent = (): boolean => GEMINI_API_KEY.length > 0;
export const usingPostgres = (): boolean => DATABASE_URL.length > 0;

export const CLIENT_DIR = path.resolve(process.cwd(), 'dist/client');
