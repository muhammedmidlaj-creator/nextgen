import crypto from 'node:crypto';

export type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export function nowIso(): string {
  return new Date().toISOString();
}

export function uid(): string {
  return crypto.randomUUID();
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

/** Error with bilingual messages and a stable machine code. */
export class HttpError extends Error {
  status: number;
  code: string;
  messageEn: string;
  messageMl: string;
  details?: unknown;

  constructor(status: number, code: string, messageEn: string, messageMl: string, details?: unknown) {
    super(messageEn);
    this.status = status;
    this.code = code;
    this.messageEn = messageEn;
    this.messageMl = messageMl;
    this.details = details;
  }
}

export function badRequest(code: string, en: string, ml: string): HttpError {
  return new HttpError(400, code, en, ml);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

export function normaliseEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_RE.test(value);
}

export function assertEmail(value: unknown): string {
  const email = normaliseEmail(value);
  if (!isValidEmail(email)) {
    throw badRequest('invalid_email', 'Enter a valid email address.', 'സാധുവായ ഇമെയിൽ വിലാസം നൽകുക.');
  }
  return email;
}

const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'letmein1',
  'admin123',
  'welcome1',
  'iloveyou',
]);

export interface PasswordProblem {
  code: string;
  en: string;
  ml: string;
}

export function passwordProblems(password: string): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  if (password.length < 10) {
    problems.push({
      code: 'length',
      en: 'Use at least 10 characters.',
      ml: 'കുറഞ്ഞത് 10 പ്രതീകങ്ങൾ ഉപയോഗിക്കുക.',
    });
  }
  if (password.length > 200) {
    problems.push({ code: 'max_length', en: 'Password is too long (max 200).', ml: 'പാസ്‌വേഡ് വളരെ നീളമുള്ളതാണ് (പരമാവധി 200).' });
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) {
    problems.push({
      code: 'case',
      en: 'Mix upper and lower case letters.',
      ml: 'വലിയക്ഷരവും ചെറിയക്ഷരവും കലർത്തുക.',
    });
  }
  if (!/[0-9]/.test(password)) {
    problems.push({ code: 'digit', en: 'Include at least one number.', ml: 'കുറഞ്ഞത് ഒരു അക്കം ഉൾപ്പെടുത്തുക.' });
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    problems.push({ code: 'common', en: 'This password is too common.', ml: 'ഈ പാസ്‌വേഡ് വളരെ സാധാരണമാണ്.' });
  }
  return problems;
}

export function assertPassword(value: unknown): string {
  if (typeof value !== 'string') {
    throw badRequest('invalid_password', 'Password is required.', 'പാസ്‌വേഡ് ആവശ്യമാണ്.');
  }
  const problems = passwordProblems(value);
  if (problems.length > 0) {
    throw new HttpError(400, 'weak_password', problems.map((p) => p.en).join(' '), problems.map((p) => p.ml).join(' '), {
      problems,
    });
  }
  return value;
}

/** Trimmed, control-character-free string with a maximum length. */
export function str(value: unknown, maxLength = 4000): string {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

export function requiredStr(value: unknown, maxLength: number, code: string, en: string, ml: string): string {
  const out = str(value, maxLength).trim();
  if (!out) throw badRequest(code, en, ml);
  return out;
}

export function toInt(value: unknown, fallback: number, min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER): number {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

export function toBoolInt(value: unknown, fallback = 0): 0 | 1 {
  if (value === true || value === 1 || value === '1' || value === 'true') return 1;
  if (value === false || value === 0 || value === '0' || value === 'false') return 0;
  return fallback === 1 ? 1 : 0;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  const candidate = typeof value === 'string' ? value.trim() : '';
  return (allowed as readonly string[]).includes(candidate) ? (candidate as T) : fallback;
}

export function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || raw.trim() === '') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export function safeJsonStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return 'null';
  }
}

export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

export function isExpired(iso: string | null | undefined): boolean {
  if (!iso) return true;
  const t = Date.parse(iso);
  return !Number.isFinite(t) || t < Date.now();
}

export function startOfUtcDayIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}
