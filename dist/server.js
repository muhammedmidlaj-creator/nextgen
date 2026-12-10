import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);

// server/index.ts
import fs3 from "node:fs";
import path3 from "node:path";
import cookieParser from "cookie-parser";
import express from "express";

// server/config.ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
function envStr(name, fallback = "") {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : fallback;
}
var NODE_ENV = envStr("NODE_ENV", "development");
var IS_PROD = NODE_ENV === "production";
var PORT = Number(envStr("PORT", "3000")) || 3e3;
var HOST = envStr("HOST", "0.0.0.0");
var DATABASE_URL = envStr("DATABASE_URL");
var DATA_DIR = path.resolve(envStr("DATA_DIR", "data"));
var APP_URL = envStr("APP_URL").replace(/\/+$/, "");
var GEMINI_API_KEY = envStr("GEMINI_API_KEY");
var AI_PROVIDER_DEFAULT = envStr("AI_PROVIDER", "gemini").toLowerCase();
var AI_MODEL_DEFAULT = envStr("AI_MODEL", "gemini-2.5-flash");
var AI_DAILY_LIMIT_DEFAULT = Number(envStr("AI_DAILY_LIMIT", "120")) || 120;
var RESEND_API_KEY = envStr("RESEND_API_KEY");
var EMAIL_FROM = envStr("EMAIL_FROM", "MJ CYBER AI <onboarding@resend.dev>");
var OWNER_EMAIL = envStr("OWNER_EMAIL").toLowerCase();
var MAX_UPLOAD_BYTES = Number(envStr("MAX_UPLOAD_BYTES", "2000000")) || 2e6;
var SESSION_TTL_DAYS = Number(envStr("SESSION_TTL_DAYS", "7")) || 7;
var SESSION_COOKIE = "mj_session";
var CSRF_COOKIE = "mj_csrf";
var CSRF_HEADER = "x-csrf-token";
function loadSessionSecret() {
  const configured = envStr("SESSION_SECRET");
  if (configured.length >= 16) return configured;
  if (configured.length > 0) {
    console.warn("[config] SESSION_SECRET is too short (<16 chars); generating a stronger one.");
  }
  const file = path.join(DATA_DIR, ".session-secret");
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(file)) {
      const existing = fs.readFileSync(file, "utf8").trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(48).toString("hex");
    fs.writeFileSync(file, generated, { mode: 384 });
    return generated;
  } catch {
    console.warn("[config] Could not persist a session secret; using an in-memory secret.");
    return crypto.randomBytes(48).toString("hex");
  }
}
var SESSION_SECRET = loadSessionSecret();
var emailConfigured = () => RESEND_API_KEY.length > 0;
var aiKeyPresent = () => GEMINI_API_KEY.length > 0;
var CLIENT_DIR = path.resolve(process.cwd(), "dist/client");

// server/auth.ts
import crypto3 from "node:crypto";

// server/db.ts
import fs2 from "node:fs";
import path2 from "node:path";
import Database from "better-sqlite3";
import { Pool } from "pg";
var kind = "sqlite";
var sqlite = null;
var pool = null;
var sqliteFile = "";
function dbDescription() {
  return {
    kind,
    target: kind === "postgres" ? "PostgreSQL (DATABASE_URL)" : `SQLite file (${sqliteFile || "data/mjcyber.db"})`
  };
}
function pgSql(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}
function isRead(sql) {
  return /^\s*(select|with|pragma|show)\b/i.test(sql);
}
function normalise(params) {
  return params.map((p) => p === void 0 ? null : p);
}
async function initDb() {
  if (kind === "postgres" && pool) return kind;
  if (kind === "sqlite" && sqlite) return kind;
  if (DATABASE_URL) {
    const needsSsl = /sslmode=require|supabase\.(co|com)|neon\.tech|render\.com/i.test(DATABASE_URL) && !/sslmode=disable/i.test(DATABASE_URL);
    pool = new Pool({
      connectionString: DATABASE_URL,
      max: 5,
      ssl: needsSsl ? { rejectUnauthorized: false } : void 0
    });
    await pool.query("SELECT 1");
    kind = "postgres";
    return kind;
  }
  fs2.mkdirSync(DATA_DIR, { recursive: true });
  sqliteFile = path2.join(DATA_DIR, "mjcyber.db");
  sqlite = new Database(sqliteFile);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  kind = "sqlite";
  return kind;
}
async function all(sql, params = []) {
  if (kind === "postgres") {
    if (!pool) throw new Error("database not initialised");
    const result = await pool.query(pgSql(sql), normalise(params));
    return result.rows;
  }
  if (!sqlite) throw new Error("database not initialised");
  return sqlite.prepare(sql).all(...normalise(params));
}
async function one(sql, params = []) {
  const rows = await all(sql, params);
  return rows.length > 0 ? rows[0] : null;
}
async function run(sql, params = []) {
  if (kind === "postgres") {
    if (!pool) throw new Error("database not initialised");
    const result = await pool.query(pgSql(sql), normalise(params));
    return { changes: result.rowCount ?? 0 };
  }
  if (!sqlite) throw new Error("database not initialised");
  if (isRead(sql)) {
    sqlite.prepare(sql).all(...normalise(params));
    return { changes: 0 };
  }
  const info = sqlite.prepare(sql).run(...normalise(params));
  return { changes: info.changes };
}
async function scalar(sql, params = []) {
  const row = await one(sql, params);
  if (!row) return 0;
  const first = Object.values(row)[0];
  const n = Number(first);
  return Number.isFinite(n) ? n : 0;
}
async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (sqlite) {
    sqlite.close();
    sqlite = null;
  }
}

// server/util.ts
import crypto2 from "node:crypto";
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function uid() {
  return crypto2.randomUUID();
}
function sha256Hex(value) {
  return crypto2.createHash("sha256").update(value, "utf8").digest("hex");
}
function randomToken(bytes = 32) {
  return crypto2.randomBytes(bytes).toString("base64url");
}
var HttpError = class extends Error {
  status;
  code;
  messageEn;
  messageMl;
  details;
  constructor(status, code, messageEn, messageMl, details) {
    super(messageEn);
    this.status = status;
    this.code = code;
    this.messageEn = messageEn;
    this.messageMl = messageMl;
    this.details = details;
  }
};
function badRequest(code, en, ml) {
  return new HttpError(400, code, en, ml);
}
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
function normaliseEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}
function isValidEmail(value) {
  return value.length <= 254 && EMAIL_RE.test(value);
}
function assertEmail(value) {
  const email = normaliseEmail(value);
  if (!isValidEmail(email)) {
    throw badRequest("invalid_email", "Enter a valid email address.", "\u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D2F \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D15.");
  }
  return email;
}
var COMMON_PASSWORDS = /* @__PURE__ */ new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "letmein1",
  "admin123",
  "welcome1",
  "iloveyou"
]);
function passwordProblems(password) {
  const problems = [];
  if (password.length < 10) {
    problems.push({
      code: "length",
      en: "Use at least 10 characters.",
      ml: "\u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E\u0D24\u0D4D 10 \u0D2A\u0D4D\u0D30\u0D24\u0D40\u0D15\u0D19\u0D4D\u0D19\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
    });
  }
  if (password.length > 200) {
    problems.push({ code: "max_length", en: "Password is too long (max 200).", ml: "\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D35\u0D33\u0D30\u0D46 \u0D28\u0D40\u0D33\u0D2E\u0D41\u0D33\u0D4D\u0D33\u0D24\u0D3E\u0D23\u0D4D (\u0D2A\u0D30\u0D2E\u0D3E\u0D35\u0D27\u0D3F 200)." });
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) {
    problems.push({
      code: "case",
      en: "Mix upper and lower case letters.",
      ml: "\u0D35\u0D32\u0D3F\u0D2F\u0D15\u0D4D\u0D37\u0D30\u0D35\u0D41\u0D02 \u0D1A\u0D46\u0D31\u0D3F\u0D2F\u0D15\u0D4D\u0D37\u0D30\u0D35\u0D41\u0D02 \u0D15\u0D32\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15."
    });
  }
  if (!/[0-9]/.test(password)) {
    problems.push({ code: "digit", en: "Include at least one number.", ml: "\u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E\u0D24\u0D4D \u0D12\u0D30\u0D41 \u0D05\u0D15\u0D4D\u0D15\u0D02 \u0D09\u0D7E\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15." });
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    problems.push({ code: "common", en: "This password is too common.", ml: "\u0D08 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D35\u0D33\u0D30\u0D46 \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23\u0D2E\u0D3E\u0D23\u0D4D." });
  }
  return problems;
}
function assertPassword(value) {
  if (typeof value !== "string") {
    throw badRequest("invalid_password", "Password is required.", "\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D3E\u0D23\u0D4D.");
  }
  const problems = passwordProblems(value);
  if (problems.length > 0) {
    throw new HttpError(400, "weak_password", problems.map((p) => p.en).join(" "), problems.map((p) => p.ml).join(" "), {
      problems
    });
  }
  return value;
}
function str(value, maxLength = 4e3) {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}
function toInt(value, fallback, min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER) {
  const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}
function toBoolInt(value, fallback = 0) {
  if (value === true || value === 1 || value === "1" || value === "true") return 1;
  if (value === false || value === 0 || value === "0" || value === "false") return 0;
  return fallback === 1 ? 1 : 0;
}
function oneOf(value, allowed, fallback) {
  const candidate = typeof value === "string" ? value.trim() : "";
  return allowed.includes(candidate) ? candidate : fallback;
}
function parseJson(raw, fallback) {
  if (typeof raw !== "string" || raw.trim() === "") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function safeJsonStringify(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return "null";
  }
}
function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1e3).toISOString();
}
function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1e3).toISOString();
}
function isExpired(iso) {
  if (!iso) return true;
  const t = Date.parse(iso);
  return !Number.isFinite(t) || t < Date.now();
}
function startOfUtcDayIso() {
  const now = /* @__PURE__ */ new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

// server/security.ts
function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    return forwarded.split(",")[0].trim().slice(0, 80);
  }
  return (req.ip || req.socket?.remoteAddress || "unknown").slice(0, 80);
}
function requestProto(req) {
  const forwarded = req.headers["x-forwarded-proto"];
  if (typeof forwarded === "string" && forwarded.length > 0) return forwarded.split(",")[0].trim();
  return req.protocol;
}
function isSecureRequest(req) {
  return requestProto(req) === "https";
}
var CSP = [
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
  "manifest-src 'self'"
].join("; ");
function securityHeaders(_req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", CSP);
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  if (IS_PROD) {
    res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
  }
  next();
}
function originGuard(req, _res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (typeof origin !== "string" || origin.length === 0 || origin === "null") return next();
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    return next(new HttpError(403, "bad_origin", "Request origin is not allowed.", "\u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D2F\u0D41\u0D1F\u0D46 \u0D09\u0D31\u0D35\u0D3F\u0D1F\u0D02 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D28\u0D40\u0D2F\u0D2E\u0D32\u0D4D\u0D32."));
  }
  const headerHost = req.headers["x-forwarded-host"] || req.headers.host || "";
  const expectedHosts = new Set(headerHost.split(",").map((h) => h.trim()).filter(Boolean));
  if (expectedHosts.size === 0 || !expectedHosts.has(originHost)) {
    return next(
      new HttpError(403, "bad_origin", "Cross-site request blocked.", "\u0D15\u0D4D\u0D30\u0D4B\u0D38\u0D4D-\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D24\u0D1F\u0D1E\u0D4D\u0D1E\u0D41.")
    );
  }
  next();
}
var buckets = /* @__PURE__ */ new Map();
function rateLimit(options) {
  return (req, res, next) => {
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
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1e3));
      res.setHeader("Retry-After", String(retryAfter));
      return next(
        new HttpError(
          429,
          "rate_limited",
          `Too many requests. Please try again in ${retryAfter} seconds.`,
          `\u0D35\u0D33\u0D30\u0D46\u0D2F\u0D27\u0D3F\u0D15\u0D02 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E. ${retryAfter} \u0D38\u0D46\u0D15\u0D4D\u0D15\u0D7B\u0D21\u0D3F\u0D28\u0D4D \u0D36\u0D47\u0D37\u0D02 \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.`
        )
      );
    }
    next();
  };
}
function userRateLimit(options) {
  return rateLimit({
    ...options,
    key: (req) => req.user?.id || clientIp(req)
  });
}
function resetRateLimits() {
  buckets.clear();
}
var sweeper = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}, 6e4);
sweeper.unref?.();
async function audit(input) {
  try {
    await run(
      `INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, meta, ip, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uid(),
        input.actorId ?? null,
        input.actorEmail ?? "",
        input.action,
        input.targetType ?? "",
        input.targetId ?? "",
        safeJsonStringify(input.meta ?? {}),
        input.ip ?? "",
        nowIso()
      ]
    );
  } catch (error) {
    console.error("[audit] failed to record entry", error.message);
  }
}

// server/auth.ts
var SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64, maxmem: 64 * 1024 * 1024 };
function hashPassword(password) {
  const salt = crypto3.randomBytes(16);
  const derived = crypto3.scryptSync(password, salt, SCRYPT.keylen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
    maxmem: SCRYPT.maxmem
  });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("hex")}$${derived.toString("hex")}`;
}
function verifyPassword(password, stored) {
  try {
    const parts = stored.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;
    const [, n, r, p, saltHex, hashHex] = parts;
    const expected = Buffer.from(hashHex, "hex");
    if (expected.length === 0) return false;
    const actual = crypto3.scryptSync(password, Buffer.from(saltHex, "hex"), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: SCRYPT.maxmem
    });
    return expected.length === actual.length && crypto3.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}
function tokenHash(token) {
  return crypto3.createHmac("sha256", SESSION_SECRET).update(token).digest("hex");
}
function cookieOptions(req, httpOnly) {
  return {
    httpOnly,
    sameSite: "lax",
    secure: isSecureRequest(req),
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60 * 1e3
  };
}
function setSessionCookies(req, res, token, csrfToken) {
  res.cookie(SESSION_COOKIE, token, cookieOptions(req, true));
  res.cookie(CSRF_COOKIE, csrfToken, cookieOptions(req, false));
}
function clearSessionCookies(req, res) {
  const base = { ...cookieOptions(req, true), maxAge: void 0 };
  res.clearCookie(SESSION_COOKIE, base);
  res.clearCookie(CSRF_COOKIE, { ...base, httpOnly: false });
}
async function createSession(userId, req, res) {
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
      String(req.headers["user-agent"] ?? "").slice(0, 300),
      nowIso(),
      daysFromNow(SESSION_TTL_DAYS)
    ]
  );
  setSessionCookies(req, res, token, csrfToken);
  return csrfToken;
}
async function revokeUserSessions(userId) {
  await run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`, [nowIso(), userId]);
}
async function attachUser(req, _res, next) {
  try {
    const raw = req.cookies?.[SESSION_COOKIE];
    if (typeof raw !== "string" || raw.length < 10) return next();
    const row = await one(
      `SELECT s.id AS session_id, s.csrf_token, s.expires_at, s.revoked_at,
              u.id, u.email, u.name, u.role, u.status, u.email_verified, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ?`,
      [tokenHash(raw)]
    );
    if (!row) return next();
    if (row.revoked_at || isExpired(row.expires_at)) {
      await run(`UPDATE sessions SET revoked_at = ? WHERE id = ?`, [nowIso(), row.session_id]);
      return next();
    }
    if (row.status !== "active") return next();
    req.user = {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name ?? ""),
      role: String(row.role),
      status: String(row.status),
      emailVerified: Number(row.email_verified) === 1,
      createdAt: String(row.created_at)
    };
    req.sessionId = String(row.session_id);
    req.csrfToken = String(row.csrf_token);
    next();
  } catch (error) {
    next(error);
  }
}
function requireAuth(req, _res, next) {
  if (!req.user) {
    return next(
      new HttpError(401, "unauthenticated", "Please sign in to continue.", "\u0D24\u0D41\u0D1F\u0D30\u0D3E\u0D7B \u0D26\u0D2F\u0D35\u0D3E\u0D2F\u0D3F \u0D38\u0D48\u0D7B \u0D07\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.")
    );
  }
  next();
}
function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new HttpError(401, "unauthenticated", "Please sign in to continue.", "\u0D24\u0D41\u0D1F\u0D30\u0D3E\u0D7B \u0D26\u0D2F\u0D35\u0D3E\u0D2F\u0D3F \u0D38\u0D48\u0D7B \u0D07\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15."));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new HttpError(
          403,
          "forbidden",
          "You do not have permission to perform this action.",
          "\u0D08 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32."
        )
      );
    }
    next();
  };
}
function requireCsrf(req, _res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  if (!req.user || !req.csrfToken) return next();
  const header = req.headers[CSRF_HEADER];
  const provided = typeof header === "string" ? header : "";
  const expected = req.csrfToken;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto3.timingSafeEqual(a, b)) {
    return next(
      new HttpError(
        403,
        "csrf_failed",
        "Security token expired. Please refresh the page and try again.",
        "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D41. \u0D2A\u0D47\u0D1C\u0D4D \u0D2A\u0D41\u0D24\u0D41\u0D15\u0D4D\u0D15\u0D3F \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
      )
    );
  }
  next();
}
function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt
  };
}
async function issueEmailToken(userId, kind2) {
  const token = randomToken(32);
  await run(
    `INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [uid(), userId, kind2, tokenHash(token), hoursFromNow(kind2 === "reset" ? 2 : 24), nowIso()]
  );
  return token;
}
async function consumeEmailToken(token, kind2) {
  if (typeof token !== "string" || token.length < 20) return null;
  const row = await one(
    `SELECT id, user_id, expires_at, used_at FROM auth_tokens WHERE token_hash = ? AND kind = ?`,
    [tokenHash(token), kind2]
  );
  if (!row || row.used_at || isExpired(row.expires_at)) return null;
  await run(`UPDATE auth_tokens SET used_at = ? WHERE id = ?`, [nowIso(), row.id]);
  return { userId: String(row.user_id) };
}

// server/content/ctf.ts
function ctfFlagHash(flag) {
  return sha256Hex(flag.trim().toLowerCase());
}
var CTF_CHALLENGES = [
  {
    slug: "subnet-scout",
    titleEn: "Subnet Scout",
    titleMl: "\u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D38\u0D4D\u0D15\u0D57\u0D1F\u0D4D\u0D1F\u0D4D",
    category: "networking",
    difficulty: "beginner",
    points: 100,
    promptEn: "A host is configured with 10.14.22.130/26. The flag is the network address of this subnet, formatted as MJ{network/bits} (for example MJ{10.0.0.0/24}).",
    promptMl: "10.14.22.130/26 \u0D0E\u0D28\u0D4D\u0D28 \u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D31\u0D47\u0D37\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D. \u0D08 \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D2E\u0D3E\u0D23\u0D4D \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D, MJ{network/bits} \u0D30\u0D42\u0D2A\u0D24\u0D4D\u0D24\u0D3F\u0D7D (\u0D09\u0D26\u0D3E: MJ{10.0.0.0/24}).",
    artifact: "host: 10.14.22.130\nmask: 255.255.255.192\nprefix: /26\nblock size: 64 addresses",
    flag: "MJ{10.14.22.128/26}",
    hints: [
      { en: "A /26 block size is 64 addresses. Find the multiple of 64 that contains 130.", ml: "/26 \u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D32\u0D3F\u0D2A\u0D4D\u0D2A\u0D02 64 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E. 130 \u0D05\u0D1F\u0D19\u0D4D\u0D19\u0D41\u0D28\u0D4D\u0D28 64-\u0D28\u0D4D\u0D31\u0D46 \u0D17\u0D41\u0D23\u0D3F\u0D24\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15." },
      { en: "64 \xD7 2 = 128, so the network starts at .128 and the usable range ends at .190.", ml: "64 \xD7 2 = 128, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D .128-\u0D7D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D3F \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F \u0D36\u0D4D\u0D30\u0D47\u0D23\u0D3F .190-\u0D7D \u0D05\u0D35\u0D38\u0D3E\u0D28\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." }
    ],
    solutionEn: "The last octet 130 falls in the block 128-191. Network address 10.14.22.128, broadcast 10.14.22.191, usable hosts .129-.190. Flag: MJ{10.14.22.128/26}.",
    solutionMl: "\u0D05\u0D35\u0D38\u0D3E\u0D28 \u0D12\u0D15\u0D4D\u0D1F\u0D31\u0D4D\u0D31\u0D4D 130, 128-191 \u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D3F\u0D7D. \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D 10.14.22.128, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D 10.14.22.191, \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E .129-.190."
  },
  {
    slug: "port-whisperer",
    titleEn: "Port Whisperer",
    titleMl: "\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D35\u0D3F\u0D38\u0D4D\u0D2A\u0D31\u0D7C",
    category: "networking",
    difficulty: "beginner",
    points: 100,
    promptEn: "Below is a sanitised scan of an authorised lab host. The flag is the single service that should never be exposed to the internet: MJ{service}.",
    promptMl: "\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D32\u0D3E\u0D2C\u0D4D \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D38\u0D3E\u0D28\u0D3F\u0D31\u0D4D\u0D31\u0D48\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D38\u0D4D\u0D15\u0D3E\u0D7B \u0D1A\u0D41\u0D35\u0D1F\u0D46. \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D24\u0D41\u0D31\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D3E\u0D24\u0D4D\u0D24 \u0D12\u0D30\u0D41 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D3E\u0D23\u0D4D \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{service}.",
    artifact: "PORT     STATE  SERVICE\n22/tcp   open   ssh\n80/tcp   open   http\n443/tcp  open   https\n3306/tcp open   mysql\n8080/tcp closed http-proxy",
    flag: "MJ{mysql}",
    hints: [
      { en: "Look for a database port among the open services.", ml: "\u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D3F\u0D1F\u0D2F\u0D3F\u0D7D \u0D12\u0D30\u0D41 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D4D \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D28\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D15." },
      { en: "Port 3306 is MySQL. Databases belong on a private network, not the public internet.", ml: "\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D 3306 MySQL \u0D06\u0D23\u0D4D. \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D41\u0D15\u0D7E \u0D2A\u0D4A\u0D24\u0D41 \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D32\u0D4D\u0D32, \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D3E\u0D23\u0D4D." }
    ],
    solutionEn: "Port 3306 (MySQL) is reachable. Even with a strong password, exposing a database multiplies the attack surface. Bind it to a private interface and use an SSH tunnel or VPN. Flag: MJ{mysql}.",
    solutionMl: "\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D 3306 (MySQL) \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D36\u0D15\u0D4D\u0D24\u0D2E\u0D3E\u0D2F \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D2F\u0D3E\u0D32\u0D41\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D4D \u0D24\u0D41\u0D31\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23 \u0D09\u0D2A\u0D30\u0D3F\u0D24\u0D32\u0D02 \u0D35\u0D7C\u0D26\u0D4D\u0D27\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D2B\u0D47\u0D38\u0D3F\u0D7D \u0D2C\u0D48\u0D7B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15."
  },
  {
    slug: "permission-puzzle",
    titleEn: "Permission Puzzle",
    titleMl: "\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D2A\u0D38\u0D3F\u0D7D",
    category: "linux",
    difficulty: "beginner",
    points: 100,
    promptEn: "An audit of a home directory shows: -rw-r--r-- 1 alice alice 1675 id_ed25519. The flag is the octal mode that an SSH private key should have: MJ{0xxx}.",
    promptMl: "\u0D12\u0D30\u0D41 \u0D39\u0D4B\u0D02 \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F\u0D2F\u0D41\u0D1F\u0D46 \u0D13\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D4D: -rw-r--r-- 1 alice alice 1675 id_ed25519. SSH \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D15\u0D40\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D47\u0D23\u0D4D\u0D1F \u0D12\u0D15\u0D4D\u0D1F\u0D7D \u0D2E\u0D4B\u0D21\u0D3E\u0D23\u0D4D \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{0xxx}.",
    artifact: "$ ls -l ~/.ssh\n-rw-r--r-- 1 alice alice 1675 id_ed25519\n-rw-r--r-- 1 alice alice  412 id_ed25519.pub",
    flag: "MJ{0600}",
    hints: [
      { en: "The key is currently world-readable, which SSH may refuse to use.", ml: "\u0D15\u0D40 \u0D07\u0D2A\u0D4D\u0D2A\u0D4B\u0D7E \u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02, SSH \u0D07\u0D24\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D35\u0D3F\u0D38\u0D2E\u0D4D\u0D2E\u0D24\u0D3F\u0D1A\u0D4D\u0D1A\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D02." },
      { en: "Owner needs read and write only: 4+2 = 6.", ml: "\u0D09\u0D1F\u0D2E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D3E\u0D2F\u0D28\u0D2F\u0D41\u0D02 \u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D02 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02: 4+2 = 6." }
    ],
    solutionEn: "chmod 600 ~/.ssh/id_ed25519 gives owner read/write and nothing to group or others. Flag: MJ{0600}.",
    solutionMl: "chmod 600 ~/.ssh/id_ed25519 \u0D09\u0D1F\u0D2E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D3E\u0D2F\u0D28/\u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{0600}."
  },
  {
    slug: "log-hunter",
    titleEn: "Log Hunter",
    titleMl: "\u0D32\u0D4B\u0D17\u0D4D \u0D39\u0D23\u0D4D\u0D1F\u0D7C",
    category: "linux",
    difficulty: "intermediate",
    points: 150,
    promptEn: "From the synthetic auth log below, find the IPv4 address that successfully logged in after repeated failures. Flag format: MJ{ip}.",
    promptMl: "\u0D1A\u0D41\u0D35\u0D1F\u0D46\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D3F\u0D28\u0D4D\u0D24\u0D31\u0D4D\u0D31\u0D3F\u0D15\u0D4D auth \u0D32\u0D4B\u0D17\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D, \u0D06\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D1A\u0D4D\u0D1A \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D36\u0D47\u0D37\u0D02 \u0D35\u0D3F\u0D1C\u0D2F\u0D15\u0D30\u0D2E\u0D3E\u0D2F\u0D3F \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D24 IPv4 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15. \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{ip}.",
    artifact: "Jan 10 10:02:11 web01 sshd[2211]: Failed password for invalid user admin from 203.0.113.9 port 51422 ssh2\nJan 10 10:02:14 web01 sshd[2213]: Failed password for invalid user admin from 203.0.113.9 port 51424 ssh2\nJan 10 10:02:17 web01 sshd[2215]: Failed password for invalid user admin from 203.0.113.9 port 51426 ssh2\nJan 10 10:02:21 web01 sshd[2217]: Accepted password for deploy from 203.0.113.9 port 51430 ssh2\nJan 10 10:02:23 web01 sshd[2217]: pam_unix(sshd:session): session opened for user deploy by (uid=0)\nJan 10 10:03:02 web01 sudo:   deploy : TTY=pts/0 ; PWD=/home/deploy ; USER=root ; COMMAND=/bin/systemctl stop auditd",
    flag: "MJ{203.0.113.9}",
    hints: [
      { en: 'Read the "Accepted password" line \u2014 it names both the user and the source.', ml: '"Accepted password" \u0D35\u0D30\u0D3F \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15 \u2014 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D46\u0D2F\u0D41\u0D02 \u0D09\u0D31\u0D35\u0D3F\u0D1F\u0D24\u0D4D\u0D24\u0D46\u0D2F\u0D41\u0D02 \u0D2A\u0D47\u0D30\u0D3F\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41.' },
      { en: "The same IP then stops the audit service: a strong sign of an attacker covering tracks.", ml: "\u0D05\u0D24\u0D47 IP \u0D2A\u0D3F\u0D28\u0D4D\u0D28\u0D40\u0D1F\u0D4D \u0D13\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41: \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D2E\u0D3E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D36\u0D4D\u0D30\u0D2E\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D38\u0D42\u0D1A\u0D28." }
    ],
    solutionEn: '203.0.113.9 failed three times against "admin", then authenticated as "deploy" and immediately stopped auditd. Document the timeline, isolate the host and rotate the deploy credential.',
    solutionMl: '203.0.113.9 "admin"-\u0D28\u0D46\u0D24\u0D3F\u0D30\u0D46 \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D35\u0D23 \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D41, \u0D36\u0D47\u0D37\u0D02 "deploy" \u0D06\u0D2F\u0D3F \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D09\u0D1F\u0D7B auditd \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D3F. \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D3F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.'
  },
  {
    slug: "reflected-signal",
    titleEn: "Reflected Signal",
    titleMl: "\u0D31\u0D3F\u0D2B\u0D4D\u0D32\u0D15\u0D4D\u0D1F\u0D21\u0D4D \u0D38\u0D3F\u0D17\u0D4D\u0D28\u0D7D",
    category: "web",
    difficulty: "beginner",
    points: 100,
    promptEn: "A search page reflects the query without encoding: /search?q=<payload>. Which vulnerability class is this? Flag: MJ{three_letter_acronym}.",
    promptMl: "\u0D12\u0D30\u0D41 \u0D38\u0D46\u0D7C\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D47\u0D1C\u0D4D \u0D15\u0D4D\u0D35\u0D31\u0D3F \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D46 \u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D46 \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41: /search?q=<payload>. \u0D07\u0D24\u0D4D \u0D0F\u0D24\u0D4D \u0D35\u0D3F\u0D2D\u0D3E\u0D17\u0D02 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24\u0D2F\u0D3E\u0D23\u0D4D? \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{three_letter_acronym}.",
    artifact: "GET /search?q=network HTTP/1.1\nHost: lab.local\n\nHTTP/1.1 200 OK\nContent-Type: text/html\n\n<h1>Results for network</h1>",
    flag: "MJ{xss}",
    hints: [
      { en: "The payload executes in the victim's browser, not on the server.", ml: "\u0D2A\u0D47\u0D32\u0D4B\u0D21\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D32\u0D32\u0D4D\u0D32, \u0D07\u0D30\u0D2F\u0D41\u0D1F\u0D46 \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D31\u0D3F\u0D32\u0D3E\u0D23\u0D4D \u0D13\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D." },
      { en: "The class is cross-site scripting.", ml: "\u0D07\u0D24\u0D4D \u0D15\u0D4D\u0D30\u0D4B\u0D38\u0D4D-\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D06\u0D23\u0D4D." }
    ],
    solutionEn: "Reflected XSS. Fix by encoding output for HTML context, using React text children, and adding a CSP without unsafe-inline. Never build HTML by concatenating user input.",
    solutionMl: "\u0D31\u0D3F\u0D2B\u0D4D\u0D32\u0D15\u0D4D\u0D1F\u0D21\u0D4D XSS. HTML \u0D15\u0D4B\u0D7A\u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, React \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D48\u0D7D\u0D21\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, unsafe-inline \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 CSP \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15."
  },
  {
    slug: "hidden-in-plain-query",
    titleEn: "Hidden in Plain Query",
    titleMl: "\u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D2F\u0D3F\u0D7D \u0D12\u0D33\u0D3F\u0D1E\u0D4D\u0D1E\u0D24\u0D4D",
    category: "web",
    difficulty: "intermediate",
    points: 150,
    promptEn: `A login handler builds SQL by string concatenation. An attacker submits the email "' OR 1=1 --". Which defence stops this completely? Flag: MJ{parameterised_queries}.`,
    promptMl: `\u0D12\u0D30\u0D41 \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D39\u0D3E\u0D7B\u0D21\u0D4D\u0D32\u0D7C \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D15\u0D7A\u0D15\u0D3E\u0D31\u0D4D\u0D31\u0D28\u0D47\u0D37\u0D7B \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D SQL \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D7B "' OR 1=1 --" \u0D38\u0D2E\u0D7C\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D07\u0D24\u0D4D \u0D2A\u0D42\u0D7C\u0D23\u0D4D\u0D23\u0D2E\u0D3E\u0D2F\u0D3F \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D02? \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{parameterised_queries}.`,
    artifact: `const q = "SELECT * FROM users WHERE email = '" + email + "' AND password_hash = '" + hash + "'";
// email = ' OR 1=1 --
// result: SELECT * FROM users WHERE email = '' OR 1=1 --' AND password_hash = '...'`,
    flag: "MJ{parameterised_queries}",
    hints: [
      { en: "Escaping quotes is fragile; separating code from data is not.", ml: "\u0D15\u0D4D\u0D35\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D38\u0D4D\u0D15\u0D47\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D2E\u0D3E\u0D23\u0D4D; \u0D15\u0D4B\u0D21\u0D41\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D41\u0D02 \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D36\u0D15\u0D4D\u0D24\u0D2E\u0D3E\u0D23\u0D4D." },
      { en: "Prepared statements send the SQL structure separately from the values.", ml: "\u0D2A\u0D4D\u0D30\u0D3F\u0D2A\u0D46\u0D2F\u0D47\u0D7C\u0D21\u0D4D \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E SQL \u0D18\u0D1F\u0D28\u0D2F\u0D41\u0D02 \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." }
    ],
    solutionEn: "Parameterised queries (prepared statements). Combine with allow-list validation, least-privilege DB users and generic error messages. A WAF is only a safety net.",
    solutionMl: "\u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D\u0D21\u0D4D \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D15\u0D7E. \u0D05\u0D32\u0D35\u0D7B\u0D38\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D35\u0D3E\u0D32\u0D3F\u0D21\u0D47\u0D37\u0D7B, \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 DB \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D4D, \u0D2A\u0D4A\u0D24\u0D41\u0D35\u0D3E\u0D2F \u0D2A\u0D3F\u0D36\u0D15\u0D4D \u0D38\u0D28\u0D4D\u0D26\u0D47\u0D36\u0D19\u0D4D\u0D19\u0D7E \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D41\u0D02 \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15."
  },
  {
    slug: "weak-link",
    titleEn: "Weak Link",
    titleMl: "\u0D26\u0D41\u0D7C\u0D2C\u0D32 \u0D15\u0D23\u0D4D\u0D23\u0D3F",
    category: "cryptography",
    difficulty: "beginner",
    points: 100,
    promptEn: "The hash 5f4dcc3b5aa765d61d8327deb882cf99 appears in a leak. Identify the algorithm and the plaintext. Flag: MJ{plaintext}.",
    promptMl: "\u0D12\u0D30\u0D41 \u0D32\u0D40\u0D15\u0D4D\u0D15\u0D3F\u0D7D 5f4dcc3b5aa765d61d8327deb882cf99 \u0D0E\u0D28\u0D4D\u0D28 \u0D39\u0D3E\u0D37\u0D4D \u0D15\u0D3E\u0D23\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D05\u0D7D\u0D17\u0D4B\u0D30\u0D3F\u0D24\u0D35\u0D41\u0D02 \u0D2A\u0D4D\u0D32\u0D46\u0D2F\u0D3F\u0D7B\u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15. \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{plaintext}.",
    artifact: "hash: 5f4dcc3b5aa765d61d8327deb882cf99\nlength: 32 hex chars (128 bits)\nnote: unsalted, from a 2010-era dump",
    flag: "MJ{password}",
    hints: [
      { en: "32 hex characters usually means MD5.", ml: "32 \u0D39\u0D46\u0D15\u0D4D\u0D38\u0D4D \u0D2A\u0D4D\u0D30\u0D24\u0D40\u0D15\u0D19\u0D4D\u0D19\u0D7E \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23\u0D2F\u0D3E\u0D2F\u0D3F MD5 \u0D06\u0D23\u0D4D." },
      { en: "It is the most common password in every leaked list.", ml: "\u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D32\u0D40\u0D15\u0D4D\u0D15\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D46\u0D2F\u0D41\u0D02 \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D3E\u0D23\u0D3F\u0D24\u0D4D." }
    ],
    solutionEn: 'MD5("password") = 5f4dcc3b5aa765d61d8327deb882cf99. MD5 is fast and unsalted, so it is trivial to crack. Store passwords with Argon2id, scrypt or bcrypt and a unique salt.',
    solutionMl: 'MD5("password") = 5f4dcc3b5aa765d61d8327deb882cf99. MD5 \u0D35\u0D47\u0D17\u0D24\u0D2F\u0D47\u0D31\u0D3F\u0D2F\u0D24\u0D41\u0D02 \u0D05\u0D7A\u0D38\u0D3E\u0D7E\u0D1F\u0D4D\u0D1F\u0D21\u0D41\u0D02 \u0D06\u0D23\u0D4D, \u0D15\u0D4D\u0D30\u0D3E\u0D15\u0D4D\u0D15\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B \u0D0E\u0D33\u0D41\u0D2A\u0D4D\u0D2A\u0D02. Argon2id, scrypt \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D bcrypt \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.'
  },
  {
    slug: "base64-basics",
    titleEn: "Encoded, Not Encrypted",
    titleMl: "\u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D24\u0D4D, \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D24\u0D32\u0D4D\u0D32",
    category: "cryptography",
    difficulty: "beginner",
    points: 100,
    promptEn: "Decode this string and submit its content: MJ{QmFzZTY0IGlzIG5vdCBlbmNyeXB0aW9u}.",
    promptMl: "\u0D08 \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D21\u0D40\u0D15\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D09\u0D33\u0D4D\u0D33\u0D1F\u0D15\u0D4D\u0D15\u0D02 \u0D38\u0D2E\u0D7C\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: MJ{QmFzZTY0IGlzIG5vdCBlbmNyeXB0aW9u}.",
    artifact: "payload: QmFzZTY0IGlzIG5vdCBlbmNyeXB0aW9u\nalphabet: A-Z a-z 0-9 + / with = padding",
    flag: "MJ{Base64 is not encryption}",
    hints: [
      { en: "Use the Base64 decoder in the Security Toolkit \u2014 nothing leaves your browser.", ml: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D1F\u0D42\u0D7E\u0D15\u0D3F\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D46 Base64 \u0D21\u0D40\u0D15\u0D4B\u0D21\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15 \u2014 \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D7C \u0D35\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D2A\u0D4B\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32." },
      { en: "Decoding is reversible by anyone; it provides no confidentiality.", ml: "\u0D21\u0D40\u0D15\u0D4B\u0D21\u0D3F\u0D02\u0D17\u0D4D \u0D06\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02; \u0D07\u0D24\u0D4D \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D24 \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32." }
    ],
    solutionEn: 'Base64 decodes to "Base64 is not encryption". Encoding is for transport, not protection: use AES-GCM or TLS when confidentiality is required.',
    solutionMl: 'Base64 "Base64 is not encryption" \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D21\u0D40\u0D15\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D3F\u0D02\u0D17\u0D4D \u0D17\u0D24\u0D3E\u0D17\u0D24\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D3E\u0D23\u0D4D, \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D23\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D32\u0D4D\u0D32. \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D24\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D AES-GCM \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D TLS \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.'
  },
  {
    slug: "packet-detective",
    titleEn: "Packet Detective",
    titleMl: "\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D15\u0D4D\u0D1F\u0D40\u0D35\u0D4D",
    category: "forensics",
    difficulty: "intermediate",
    points: 150,
    promptEn: "A capture excerpt shows one TCP stream. What credential was sent in clear text? Flag: MJ{username:password}.",
    promptMl: "\u0D12\u0D30\u0D41 \u0D15\u0D4D\u0D2F\u0D3E\u0D2A\u0D4D\u0D1A\u0D7C \u0D0E\u0D15\u0D4D\u0D38\u0D7C\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D12\u0D30\u0D41 TCP \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D40\u0D02. \u0D15\u0D4D\u0D32\u0D3F\u0D2F\u0D7C \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D05\u0D2F\u0D1A\u0D4D\u0D1A \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D7D \u0D0E\u0D28\u0D4D\u0D24\u0D4D? \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{username:password}.",
    artifact: "10.0.0.5:52344 -> 10.0.0.9:21  [PSH, ACK]\nUSER analyst\n10.0.0.9:21 -> 10.0.0.5:52344 [ACK] 331 Please specify the password.\n10.0.0.5:52344 -> 10.0.0.9:21  [PSH, ACK]\nPASS LabOnly2026!\n10.0.0.9:21 -> 10.0.0.5:52344 [ACK] 230 Login successful.",
    flag: "MJ{analyst:LabOnly2026!}",
    hints: [
      { en: "Port 21 is FTP, which sends credentials unencrypted.", ml: "\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D 21 FTP \u0D06\u0D23\u0D4D, \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D46 \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
      { en: "Read the USER and PASS command lines.", ml: "USER, PASS \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D \u0D35\u0D30\u0D3F\u0D15\u0D7E \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." }
    ],
    solutionEn: "FTP transmits USER and PASS in clear text: analyst / LabOnly2026!. Replace FTP with SFTP or FTPS, and rotate any credential that ever crossed an unencrypted link.",
    solutionMl: "FTP USER, PASS \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D15\u0D4D\u0D32\u0D3F\u0D2F\u0D7C \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41: analyst / LabOnly2026!. FTP-\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D15\u0D30\u0D02 SFTP \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D FTPS \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D7D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15."
  },
  {
    slug: "header-clues",
    titleEn: "Header Clues",
    titleMl: "\u0D39\u0D46\u0D21\u0D7C \u0D38\u0D42\u0D1A\u0D28\u0D15\u0D7E",
    category: "forensics",
    difficulty: "advanced",
    points: 200,
    promptEn: "Which response header in the excerpt would have prevented the page from being framed by an attacker? Flag: MJ{header-name}.",
    promptMl: "\u0D0E\u0D15\u0D4D\u0D38\u0D7C\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D46 \u0D0F\u0D24\u0D4D \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23 \u0D39\u0D46\u0D21\u0D7C \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D7B \u0D2A\u0D47\u0D1C\u0D4D \u0D2B\u0D4D\u0D30\u0D46\u0D2F\u0D3F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D24\u0D1F\u0D2F\u0D41\u0D2E\u0D3E\u0D2F\u0D3F\u0D30\u0D41\u0D28\u0D4D\u0D28\u0D41? \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{header-name}.",
    artifact: 'HTTP/1.1 200 OK\nServer: nginx\nContent-Type: text/html\nSet-Cookie: session=abc; Path=/\nCache-Control: no-store\n\n<!-- page contains an authenticated "delete account" button -->',
    flag: "MJ{x-frame-options}",
    hints: [
      { en: "The attack that overlays a page inside a frame is clickjacking.", ml: "\u0D2B\u0D4D\u0D30\u0D46\u0D2F\u0D3F\u0D2E\u0D3F\u0D28\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D2A\u0D47\u0D1C\u0D4D \u0D13\u0D35\u0D7C\u0D32\u0D47 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28 \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D02 \u0D15\u0D4D\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D4D\u200C\u0D1C\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D \u0D06\u0D23\u0D4D." },
      { en: "Either X-Frame-Options: DENY or a CSP frame-ancestors directive works.", ml: "X-Frame-Options: DENY \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D CSP frame-ancestors \u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D02 \u0D2B\u0D32\u0D2A\u0D4D\u0D30\u0D26\u0D2E\u0D3E\u0D23\u0D4D." }
    ],
    solutionEn: "X-Frame-Options: DENY (or CSP frame-ancestors 'none'). The excerpt also lacks HttpOnly and Secure on the session cookie, and no HSTS or CSP at all.",
    solutionMl: "X-Frame-Options: DENY (\u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D CSP frame-ancestors 'none'). \u0D0E\u0D15\u0D4D\u0D38\u0D7C\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D38\u0D46\u0D37\u0D7B \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D4D\u0D15\u0D4D HttpOnly, Secure \u0D07\u0D32\u0D4D\u0D32, HSTS-\u0D09\u0D02 CSP-\u0D2F\u0D41\u0D02 \u0D07\u0D32\u0D4D\u0D32."
  },
  {
    slug: "loop-challenge",
    titleEn: "Loop Challenge",
    titleMl: "\u0D32\u0D42\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D32\u0D1E\u0D4D\u0D1A\u0D4D",
    category: "programming",
    difficulty: "beginner",
    points: 100,
    promptEn: "What does this script print? Flag format: MJ{output} (digits only).\n\nlet total = 0;\nfor (let i = 1; i <= 5; i++) total += i * i;\nconsole.log(total);",
    promptMl: "\u0D08 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D2A\u0D4D\u0D30\u0D3F\u0D28\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D02? \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D: MJ{output} (\u0D05\u0D15\u0D4D\u0D15\u0D19\u0D4D\u0D19\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02).\n\nlet total = 0;\nfor (let i = 1; i <= 5; i++) total += i * i;\nconsole.log(total);",
    artifact: "let total = 0;\nfor (let i = 1; i <= 5; i++) total += i * i;\nconsole.log(total);",
    flag: "MJ{55}",
    hints: [
      { en: "The loop adds the squares 1, 4, 9, 16 and 25.", ml: "\u0D32\u0D42\u0D2A\u0D4D\u0D2A\u0D4D 1, 4, 9, 16, 25 \u0D0E\u0D28\u0D4D\u0D28 \u0D35\u0D7C\u0D17\u0D4D\u0D17\u0D19\u0D4D\u0D19\u0D7E \u0D15\u0D42\u0D1F\u0D4D\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41." },
      { en: "1+4+9+16+25 = 55.", ml: "1+4+9+16+25 = 55." }
    ],
    solutionEn: "Sum of squares from 1 to 5 is 1+4+9+16+25 = 55.",
    solutionMl: "1 \u0D2E\u0D41\u0D24\u0D7D 5 \u0D35\u0D30\u0D46\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D35\u0D7C\u0D17\u0D4D\u0D17\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D24\u0D41\u0D15 55 \u0D06\u0D23\u0D4D."
  },
  {
    slug: "regex-hunt",
    titleEn: "Regex Hunt",
    titleMl: "\u0D31\u0D46\u0D1C\u0D15\u0D4D\u0D38\u0D4D \u0D39\u0D23\u0D4D\u0D1F\u0D4D",
    category: "programming",
    difficulty: "intermediate",
    points: 150,
    promptEn: "In the text below, exactly one string is a valid IPv4 address. Submit it: MJ{ip}.",
    promptMl: "\u0D1A\u0D41\u0D35\u0D1F\u0D46\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D12\u0D30\u0D41 \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D2F IPv4 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D2E\u0D3E\u0D23\u0D4D. \u0D05\u0D24\u0D4D \u0D38\u0D2E\u0D7C\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: MJ{ip}.",
    artifact: "hosts:\n- 192.168.1.300\n- 256.10.10.10\n- 10.0.0.255\n- 172.16.1.01\n- 999.999.999.999",
    flag: "MJ{10.0.0.255}",
    hints: [
      { en: 'Each octet must be 0-255 and have no leading zero unless it is "0".', ml: '\u0D13\u0D30\u0D4B \u0D12\u0D15\u0D4D\u0D1F\u0D31\u0D4D\u0D31\u0D41\u0D02 0-255 \u0D06\u0D2F\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02, "0" \u0D05\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D2E\u0D41\u0D7B\u0D28\u0D3F\u0D30 \u0D2A\u0D42\u0D1C\u0D4D\u0D2F\u0D02 \u0D2A\u0D3E\u0D1F\u0D3F\u0D32\u0D4D\u0D32.' },
      { en: "192.168.1.300 and 256.x exceed 255; 172.16.1.01 has a leading zero.", ml: "192.168.1.300, 256.x 255 \u0D15\u0D35\u0D3F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41; 172.16.1.01-\u0D7D \u0D2E\u0D41\u0D7B\u0D28\u0D3F\u0D30 \u0D2A\u0D42\u0D1C\u0D4D\u0D2F\u0D02 \u0D09\u0D23\u0D4D\u0D1F\u0D4D." }
    ],
    solutionEn: "Only 10.0.0.255 satisfies all octet rules. A strict regex: ^((25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$",
    solutionMl: "10.0.0.255 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D28\u0D3F\u0D2F\u0D2E\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D2A\u0D3E\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D15\u0D7C\u0D36\u0D28\u0D2E\u0D3E\u0D2F regex \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D13\u0D15\u0D4D\u0D1F\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
  }
];

// server/content/curriculum.ts
var CURRICULUM = [
  {
    slug: "cyber-foundations",
    level: "absolute_beginner",
    titleEn: "Cybersecurity Foundations",
    titleMl: "\u0D38\u0D48\u0D2C\u0D7C \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D2F\u0D41\u0D1F\u0D46 \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D19\u0D4D\u0D19\u0D7E",
    summaryEn: "Start from zero: what security protects, how attacks actually work, and the habits that stop most of them.",
    summaryMl: "\u0D2A\u0D42\u0D1C\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D41\u0D15: \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37 \u0D0E\u0D28\u0D4D\u0D24\u0D3F\u0D28\u0D46 \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D28\u0D1F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D05\u0D35\u0D2F\u0D3F\u0D7D \u0D2D\u0D42\u0D30\u0D3F\u0D2D\u0D3E\u0D17\u0D35\u0D41\u0D02 \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28 \u0D36\u0D40\u0D32\u0D19\u0D4D\u0D19\u0D7E.",
    icon: "shield",
    orderIndex: 1,
    modules: [
      {
        titleEn: "Security thinking",
        titleMl: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D1A\u0D3F\u0D28\u0D4D\u0D24\u0D3E\u0D30\u0D40\u0D24\u0D3F",
        summaryEn: "The mental models professionals use before touching any tool.",
        summaryMl: "\u0D0F\u0D24\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D32\u0D41\u0D02 \u0D1F\u0D42\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D2A\u0D4D\u0D30\u0D4A\u0D2B\u0D37\u0D23\u0D32\u0D41\u0D15\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D2E\u0D3E\u0D28\u0D38\u0D3F\u0D15 \u0D2E\u0D3E\u0D24\u0D43\u0D15\u0D15\u0D7E.",
        lessons: [
          {
            slug: "cia-triad",
            titleEn: "The CIA triad and risk",
            titleMl: "CIA \u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4B\u0D23\u0D35\u0D41\u0D02 \u0D31\u0D3F\u0D38\u0D4D\u0D15\u0D41\u0D02",
            objectivesEn: "- Define confidentiality, integrity and availability\n- Explain risk as threat \xD7 vulnerability \xD7 impact\n- Classify a real incident using the triad",
            objectivesMl: "- \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D24, \u0D38\u0D2E\u0D17\u0D4D\u0D30\u0D24, \u0D32\u0D2D\u0D4D\u0D2F\u0D24 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D31\u0D3F\u0D38\u0D4D\u0D15\u0D4D = \u0D2D\u0D40\u0D37\u0D23\u0D3F \xD7 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \xD7 \u0D06\u0D18\u0D3E\u0D24\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D12\u0D30\u0D41 \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D38\u0D02\u0D2D\u0D35\u0D02 \u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4B\u0D23\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D35\u0D7C\u0D17\u0D4D\u0D17\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Why three properties?

Every security decision protects at least one of three properties:

- **Confidentiality** \u2014 only authorised people can read the data. Example: patient records in a hospital.
- **Integrity** \u2014 data is accurate and has not been altered. Example: a bank balance, or a signed software update.
- **Availability** \u2014 systems respond when legitimate users need them. Example: a hospital's appointment system during an emergency.

**Risk** is not the same as a threat. A threat is something that can cause harm (a phishing gang). A vulnerability is a weakness that lets the threat succeed (an unpatched server). Impact is the damage if it succeeds. Professionals write this as:

\`Risk = Threat \xD7 Vulnerability \xD7 Impact\`

If any factor is zero, the risk is close to zero \u2014 which is why removing a vulnerability is often cheaper than hunting attackers.

## Real defensive example

A retail company discovers that a database backup was readable by every employee. Nothing was stolen, so availability and integrity were fine \u2014 but confidentiality was broken. The fix is not "buy a firewall"; it is correcting file permissions, limiting who can read backups, and auditing access logs. This is why beginners should always ask *which property failed* before choosing a control.`,
            contentMl: `## \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D4D \u0D17\u0D41\u0D23\u0D19\u0D4D\u0D19\u0D7E?

\u0D13\u0D30\u0D4B \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D24\u0D40\u0D30\u0D41\u0D2E\u0D3E\u0D28\u0D35\u0D41\u0D02 \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E\u0D24\u0D4D \u0D12\u0D30\u0D41 \u0D17\u0D41\u0D23\u0D24\u0D4D\u0D24\u0D46\u0D2F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D32\u0D41\u0D02 \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41:

- **\u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D24 (Confidentiality)** \u2014 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02. \u0D09\u0D26\u0D3E: \u0D06\u0D36\u0D41\u0D2A\u0D24\u0D4D\u0D30\u0D3F\u0D2F\u0D3F\u0D32\u0D46 \u0D30\u0D4B\u0D17\u0D3F \u0D30\u0D47\u0D16\u0D15\u0D7E.
- **\u0D38\u0D2E\u0D17\u0D4D\u0D30\u0D24 (Integrity)** \u2014 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D35\u0D41\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D3E\u0D24\u0D4D\u0D24\u0D24\u0D41\u0D2E\u0D3E\u0D23\u0D4D. \u0D09\u0D26\u0D3E: \u0D2C\u0D3E\u0D19\u0D4D\u0D15\u0D4D \u0D2C\u0D3E\u0D32\u0D7B\u0D38\u0D4D, \u0D38\u0D48\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D38\u0D4B\u0D2B\u0D4D\u0D31\u0D4D\u0D31\u0D4D\u0D35\u0D46\u0D2F\u0D7C \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D.
- **\u0D32\u0D2D\u0D4D\u0D2F\u0D24 (Availability)** \u2014 \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D41\u0D33\u0D4D\u0D33\u0D2A\u0D4D\u0D2A\u0D4B\u0D7E \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D09\u0D26\u0D3E: \u0D05\u0D1F\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D30 \u0D38\u0D3E\u0D39\u0D1A\u0D30\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D06\u0D36\u0D41\u0D2A\u0D24\u0D4D\u0D30\u0D3F\u0D2F\u0D41\u0D1F\u0D46 \u0D05\u0D2A\u0D4D\u0D2A\u0D4B\u0D2F\u0D3F\u0D28\u0D4D\u0D31\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02.

**\u0D31\u0D3F\u0D38\u0D4D\u0D15\u0D4D** \u0D0E\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2D\u0D40\u0D37\u0D23\u0D3F \u0D05\u0D32\u0D4D\u0D32. \u0D2D\u0D40\u0D37\u0D23\u0D3F \u0D39\u0D3E\u0D28\u0D3F \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D15\u0D34\u0D3F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3E\u0D23\u0D4D (\u0D2B\u0D3F\u0D37\u0D3F\u0D02\u0D17\u0D4D \u0D38\u0D02\u0D18\u0D02). \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D2D\u0D40\u0D37\u0D23\u0D3F\u0D2F\u0D46 \u0D35\u0D3F\u0D1C\u0D2F\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D35\u0D40\u0D34\u0D4D\u0D1A\u0D2F\u0D3E\u0D23\u0D4D (\u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D4D\u0D24 \u0D38\u0D46\u0D7C\u0D35\u0D7C). \u0D35\u0D3F\u0D1C\u0D2F\u0D3F\u0D1A\u0D4D\u0D1A\u0D3E\u0D7D \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D28\u0D37\u0D4D\u0D1F\u0D2E\u0D3E\u0D23\u0D4D \u0D06\u0D18\u0D3E\u0D24\u0D02.

\`\u0D31\u0D3F\u0D38\u0D4D\u0D15\u0D4D = \u0D2D\u0D40\u0D37\u0D23\u0D3F \xD7 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \xD7 \u0D06\u0D18\u0D3E\u0D24\u0D02\`

\u0D0F\u0D24\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D32\u0D41\u0D02 \u0D12\u0D28\u0D4D\u0D28\u0D4D \u0D2A\u0D42\u0D1C\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F\u0D3E\u0D7D \u0D31\u0D3F\u0D38\u0D4D\u0D15\u0D4D \u0D0F\u0D15\u0D26\u0D47\u0D36\u0D02 \u0D2A\u0D42\u0D1C\u0D4D\u0D2F\u0D2E\u0D3E\u0D23\u0D4D \u2014 \u0D05\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D3F\u0D15\u0D33\u0D46 \u0D24\u0D47\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2A\u0D32\u0D2A\u0D4D\u0D2A\u0D4B\u0D34\u0D41\u0D02 \u0D35\u0D3F\u0D32\u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E\u0D24\u0D3E\u0D23\u0D4D.

## \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27 \u0D09\u0D26\u0D3E\u0D39\u0D30\u0D23\u0D02

\u0D12\u0D30\u0D41 \u0D15\u0D2E\u0D4D\u0D2A\u0D28\u0D3F\u0D2F\u0D41\u0D1F\u0D46 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D4D \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D1C\u0D40\u0D35\u0D28\u0D15\u0D4D\u0D15\u0D3E\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D2E\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F. \u0D2E\u0D4B\u0D37\u0D23\u0D02 \u0D28\u0D1F\u0D28\u0D4D\u0D28\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32, \u0D32\u0D2D\u0D4D\u0D2F\u0D24\u0D2F\u0D41\u0D02 \u0D38\u0D2E\u0D17\u0D4D\u0D30\u0D24\u0D2F\u0D41\u0D02 \u0D15\u0D41\u0D34\u0D2A\u0D4D\u0D2A\u0D2E\u0D3F\u0D32\u0D4D\u0D32 \u2014 \u0D2A\u0D15\u0D4D\u0D37\u0D47 \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D24 \u0D32\u0D02\u0D18\u0D3F\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D41. \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02 "\u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D35\u0D3E\u0D19\u0D4D\u0D19\u0D41\u0D15" \u0D0E\u0D28\u0D4D\u0D28\u0D24\u0D32\u0D4D\u0D32; \u0D2B\u0D2F\u0D7D \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15, \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D13\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D3E\u0D23\u0D4D. \u0D0F\u0D24\u0D4D \u0D17\u0D41\u0D23\u0D2E\u0D3E\u0D23\u0D4D \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D24\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D1A\u0D4B\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.`,
            exerciseEn: "Pick a news story about a breach. Write three lines: which CIA property failed, what vulnerability allowed it, and one control that would have prevented it.",
            exerciseMl: "\u0D12\u0D30\u0D41 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E \u0D32\u0D02\u0D18\u0D28 \u0D35\u0D3E\u0D7C\u0D24\u0D4D\u0D24 \u0D24\u0D3F\u0D30\u0D1E\u0D4D\u0D1E\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D4D \u0D35\u0D30\u0D3F\u0D15\u0D7E \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15: \u0D0F\u0D24\u0D4D CIA \u0D17\u0D41\u0D23\u0D02 \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D41, \u0D0F\u0D24\u0D4D \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D1A\u0D4D\u0D1A\u0D41, \u0D24\u0D1F\u0D2F\u0D3E\u0D7B \u0D0F\u0D24\u0D4D \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D02 \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D2E\u0D3E\u0D2F\u0D3F\u0D30\u0D41\u0D28\u0D4D\u0D28\u0D41.",
            revisionEn: "- CIA = confidentiality, integrity, availability\n- Risk needs a threat, a vulnerability and an impact\n- Fix the weakest factor, not the loudest one",
            revisionMl: "- CIA = \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D24, \u0D38\u0D2E\u0D17\u0D4D\u0D30\u0D24, \u0D32\u0D2D\u0D4D\u0D2F\u0D24\n- \u0D31\u0D3F\u0D38\u0D4D\u0D15\u0D3F\u0D28\u0D4D \u0D2D\u0D40\u0D37\u0D23\u0D3F, \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24, \u0D06\u0D18\u0D3E\u0D24\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D35\u0D47\u0D23\u0D02\n- \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D2E\u0D3E\u0D2F \u0D18\u0D1F\u0D15\u0D02 \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15",
            minutes: 12
          },
          {
            slug: "attack-surface",
            titleEn: "Attack surface and threat actors",
            titleMl: "\u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23 \u0D09\u0D2A\u0D30\u0D3F\u0D24\u0D32\u0D35\u0D41\u0D02 \u0D2D\u0D40\u0D37\u0D23\u0D3F \u0D05\u0D2D\u0D3F\u0D28\u0D47\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D33\u0D41\u0D02",
            objectivesEn: "- List the parts of a system an attacker can reach\n- Distinguish opportunistic from targeted attacks\n- Reduce attack surface with concrete changes",
            objectivesMl: "- \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D28\u0D4D \u0D0E\u0D24\u0D4D\u0D24\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D2D\u0D3E\u0D17\u0D19\u0D4D\u0D19\u0D7E \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\n- \u0D05\u0D35\u0D38\u0D30\u0D35\u0D3E\u0D26 \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D2C\u0D26\u0D4D\u0D27\u0D35\u0D41\u0D02 \u0D24\u0D2E\u0D4D\u0D2E\u0D3F\u0D7D \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D32\u0D42\u0D1F\u0D46 \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23 \u0D09\u0D2A\u0D30\u0D3F\u0D24\u0D32\u0D02 \u0D15\u0D41\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## What is the attack surface?

The attack surface is every place an attacker can interact with your system: open ports, web forms, APIs, file uploads, employee email, third-party libraries, DNS records, and even your Wi-Fi.

Two habits reduce it dramatically:

1. **Remove what you do not use.** A disabled service cannot be exploited. Close unused ports, delete dormant accounts, uninstall plugins.
2. **Assume the exposed part will be probed.** Anything reachable from the internet needs patching, logging and authentication.

## Who attacks, and why?

- **Opportunistic criminals** run automated scanners looking for any unpatched host. They do not choose you personally.
- **Ransomware crews** buy access from initial-access brokers and encrypt data for payment.
- **Insiders** misuse legitimate access \u2014 often accidentally.
- **Nation-state and hacktivist groups** target specific sectors with patience and custom tools.

Defensive consequence: against opportunistic attacks, basics (patching, MFA, backups) win most of the time. Against targeted attacks, you also need detection, segmentation and an incident response plan.`,
            contentMl: `## \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23 \u0D09\u0D2A\u0D30\u0D3F\u0D24\u0D32\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3E\u0D7D \u0D0E\u0D28\u0D4D\u0D24\u0D4D?

\u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D28\u0D4D \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D07\u0D1F\u0D2A\u0D34\u0D15\u0D3E\u0D28\u0D3E\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D38\u0D4D\u0D25\u0D32\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D2E\u0D3E\u0D23\u0D4D \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23 \u0D09\u0D2A\u0D30\u0D3F\u0D24\u0D32\u0D02: \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E, \u0D35\u0D46\u0D2C\u0D4D \u0D2B\u0D4B\u0D2E\u0D41\u0D15\u0D7E, API-\u0D15\u0D7E, \u0D2B\u0D2F\u0D7D \u0D05\u0D2A\u0D4D\u200C\u0D32\u0D4B\u0D21\u0D41\u0D15\u0D7E, \u0D1C\u0D40\u0D35\u0D28\u0D15\u0D4D\u0D15\u0D3E\u0D30\u0D41\u0D1F\u0D46 \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D, \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D3E\u0D02 \u0D15\u0D15\u0D4D\u0D37\u0D3F \u0D32\u0D48\u0D2C\u0D4D\u0D30\u0D31\u0D3F\u0D15\u0D7E, DNS \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D41\u0D15\u0D7E, Wi-Fi.

\u0D09\u0D2A\u0D30\u0D3F\u0D24\u0D32\u0D02 \u0D15\u0D41\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D30\u0D23\u0D4D\u0D1F\u0D4D \u0D36\u0D40\u0D32\u0D19\u0D4D\u0D19\u0D7E:

1. **\u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24\u0D24\u0D4D \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D41\u0D15.** \u0D28\u0D3F\u0D7C\u0D1C\u0D4D\u0D1C\u0D40\u0D35\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D2F \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D3F\u0D28\u0D46 \u0D1A\u0D42\u0D37\u0D23\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32. \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D05\u0D1F\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D28\u0D3F\u0D7C\u0D1C\u0D4D\u0D1C\u0D40\u0D35 \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15.
2. **\u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28 \u0D2D\u0D3E\u0D17\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D15\u0D30\u0D41\u0D24\u0D41\u0D15.** \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D0E\u0D24\u0D4D\u0D24\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D41\u0D02 \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D3F\u0D02\u0D17\u0D4D, \u0D32\u0D4B\u0D17\u0D3F\u0D02\u0D17\u0D4D, \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D35\u0D47\u0D23\u0D02.

## \u0D06\u0D30\u0D3E\u0D23\u0D4D \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D?

- **\u0D05\u0D35\u0D38\u0D30\u0D35\u0D3E\u0D26 \u0D15\u0D41\u0D31\u0D4D\u0D31\u0D35\u0D3E\u0D33\u0D3F\u0D15\u0D7E** \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D4D\u0D24 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D24\u0D47\u0D1F\u0D3F \u0D13\u0D1F\u0D4D\u0D1F\u0D4B\u0D2E\u0D47\u0D31\u0D4D\u0D31\u0D21\u0D4D \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D31\u0D41\u0D15\u0D7E \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.
- **\u0D31\u0D3E\u0D7B\u0D38\u0D02\u0D35\u0D46\u0D2F\u0D7C \u0D38\u0D02\u0D18\u0D19\u0D4D\u0D19\u0D7E** \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D35\u0D3E\u0D19\u0D4D\u0D19\u0D3F \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41.
- **\u0D07\u0D7B\u0D38\u0D48\u0D21\u0D7C\u0D2E\u0D3E\u0D7C** \u0D28\u0D3F\u0D2F\u0D2E\u0D2A\u0D30\u0D2E\u0D3E\u0D2F \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D26\u0D41\u0D30\u0D41\u0D2A\u0D2F\u0D4B\u0D17\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41 \u2014 \u0D2A\u0D32\u0D2A\u0D4D\u0D2A\u0D4B\u0D34\u0D41\u0D02 \u0D05\u0D2C\u0D26\u0D4D\u0D27\u0D24\u0D4D\u0D24\u0D3F\u0D7D.
- **\u0D30\u0D3E\u0D37\u0D4D\u0D1F\u0D4D\u0D30 \u0D38\u0D02\u0D18\u0D19\u0D4D\u0D19\u0D7E** \u0D2A\u0D4D\u0D30\u0D24\u0D4D\u0D2F\u0D47\u0D15 \u0D2E\u0D47\u0D16\u0D32\u0D15\u0D33\u0D46 \u0D15\u0D4D\u0D37\u0D2E\u0D2F\u0D4B\u0D1F\u0D46 \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D2E\u0D3F\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41.

\u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27 \u0D24\u0D40\u0D30\u0D41\u0D2E\u0D3E\u0D28\u0D02: \u0D05\u0D35\u0D38\u0D30\u0D35\u0D3E\u0D26 \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D46\u0D24\u0D3F\u0D30\u0D46 \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D3F\u0D02\u0D17\u0D4D, MFA, \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D2E\u0D24\u0D3F. \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D2C\u0D26\u0D4D\u0D27 \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D15\u0D4D\u0D37\u0D7B, \u0D38\u0D46\u0D17\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D47\u0D37\u0D7B, \u0D07\u0D7B\u0D38\u0D3F\u0D21\u0D28\u0D4D\u0D31\u0D4D \u0D31\u0D46\u0D38\u0D4D\u0D2A\u0D4B\u0D7A\u0D38\u0D4D \u0D2A\u0D4D\u0D32\u0D3E\u0D7B \u0D15\u0D42\u0D1F\u0D3F \u0D35\u0D47\u0D23\u0D02.`,
            exerciseEn: "List every exposed surface of a small app you own: domain, subdomains, open ports, upload forms, API keys. Mark each as patched, monitored, or unknown.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D06\u0D2A\u0D4D\u0D2A\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28 \u0D09\u0D2A\u0D30\u0D3F\u0D24\u0D32\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15: \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D3F\u0D7B, \u0D38\u0D2C\u0D4D\u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D3F\u0D28\u0D41\u0D15\u0D7E, \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E, \u0D05\u0D2A\u0D4D\u200C\u0D32\u0D4B\u0D21\u0D4D \u0D2B\u0D4B\u0D2E\u0D41\u0D15\u0D7E, API \u0D15\u0D40\u0D15\u0D7E. \u0D13\u0D30\u0D4B\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D24\u0D4D, \u0D28\u0D3F\u0D30\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D, \u0D05\u0D1C\u0D4D\u0D1E\u0D3E\u0D24\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D05\u0D1F\u0D2F\u0D3E\u0D33\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15.",
            revisionEn: "- Attack surface = everything reachable\n- Opportunistic vs targeted attacks need different controls\n- Disable unused services before adding new tools",
            revisionMl: "- \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23 \u0D09\u0D2A\u0D30\u0D3F\u0D24\u0D32\u0D02 = \u0D0E\u0D24\u0D4D\u0D24\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D02\n- \u0D05\u0D35\u0D38\u0D30\u0D35\u0D3E\u0D26/\u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D2C\u0D26\u0D4D\u0D27 \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D4D\u0D2F\u0D24\u0D4D\u0D2F\u0D38\u0D4D\u0D24 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E\n- \u0D2A\u0D41\u0D24\u0D3F\u0D2F \u0D1F\u0D42\u0D33\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D7E \u0D13\u0D2B\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15",
            minutes: 14
          }
        ]
      },
      {
        titleEn: "Everyday defense",
        titleMl: "\u0D26\u0D48\u0D28\u0D02\u0D26\u0D3F\u0D28 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D02",
        summaryEn: "Controls that stop the majority of real-world attacks.",
        summaryMl: "\u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D32\u0D4B\u0D15 \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D2D\u0D42\u0D30\u0D3F\u0D2D\u0D3E\u0D17\u0D35\u0D41\u0D02 \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E.",
        lessons: [
          {
            slug: "passwords-mfa",
            titleEn: "Passwords, MFA and password managers",
            titleMl: "\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D15\u0D7E, MFA, \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2E\u0D3E\u0D28\u0D47\u0D1C\u0D7C",
            objectivesEn: "- Explain why length beats complexity\n- Configure phishing-resistant MFA\n- Use a password manager safely",
            objectivesMl: "- \u0D28\u0D40\u0D33\u0D02 \u0D38\u0D19\u0D4D\u0D15\u0D40\u0D7C\u0D23\u0D4D\u0D23\u0D24\u0D2F\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D28\u0D32\u0D4D\u0D32\u0D24\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D2B\u0D3F\u0D37\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27 MFA \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2E\u0D3E\u0D28\u0D47\u0D1C\u0D7C \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Length beats symbols

Attackers do not guess; they try billions of candidates per second against leaked hashes. A 16-character passphrase such as \`rainy-lantern-market-42\` has far more entropy than \`P@ssw0rd!\` and is easier to remember. Reusing one password is the real danger: one breached forum exposes every account that shares it.

## Multi-factor authentication

MFA adds a second proof. Ranked by strength:

1. **Passkeys / FIDO2 hardware keys** \u2014 bound to the real domain, resistant to phishing.
2. **Authenticator app codes (TOTP)** \u2014 good, but a user can be tricked into typing a code on a fake site.
3. **SMS codes** \u2014 better than nothing; vulnerable to SIM swap.

## Use a manager

A password manager generates unique random passwords per site, stores them encrypted, and autofills only on the matching domain. Protect it with a long master passphrase plus MFA. Never paste passwords into chat tools, AI assistants or shell history \u2014 this app never asks for them.

## Real defensive example

After a credential-stuffing wave, a company enforces passkeys for administrators and TOTP for everyone else. Reused passwords from an old breach stop working because each account now requires a second factor that the attacker does not have.`,
            contentMl: `## \u0D28\u0D40\u0D33\u0D02 \u0D1A\u0D3F\u0D39\u0D4D\u0D28\u0D19\u0D4D\u0D19\u0D33\u0D46\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28\u0D02

\u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D3F\u0D15\u0D7E \u0D0A\u0D39\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32; \u0D32\u0D40\u0D15\u0D4D\u0D15\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D39\u0D3E\u0D37\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D46\u0D24\u0D3F\u0D30\u0D46 \u0D38\u0D46\u0D15\u0D4D\u0D15\u0D7B\u0D21\u0D3F\u0D7D \u0D15\u0D4B\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D15\u0D4D\u0D15\u0D3F\u0D28\u0D4D \u0D36\u0D4D\u0D30\u0D2E\u0D19\u0D4D\u0D19\u0D7E \u0D28\u0D1F\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41. \`rainy-lantern-market-42\` \u0D2A\u0D4B\u0D32\u0D41\u0D33\u0D4D\u0D33 16 \u0D05\u0D15\u0D4D\u0D37\u0D30 \u0D2A\u0D3E\u0D38\u0D4D\u0D2B\u0D4D\u0D30\u0D47\u0D38\u0D3F\u0D28\u0D4D \`P@ssw0rd!\`-\u0D28\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D0E\u0D7B\u0D1F\u0D4D\u0D30\u0D4B\u0D2A\u0D3F \u0D09\u0D23\u0D4D\u0D1F\u0D4D, \u0D13\u0D7C\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D02 \u0D0E\u0D33\u0D41\u0D2A\u0D4D\u0D2A\u0D2E\u0D3E\u0D23\u0D4D. \u0D12\u0D30\u0D47 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D06\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3E\u0D23\u0D4D \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D05\u0D2A\u0D15\u0D1F\u0D02: \u0D12\u0D30\u0D41 \u0D2B\u0D4B\u0D31\u0D02 \u0D32\u0D40\u0D15\u0D4D\u0D15\u0D3E\u0D2F\u0D3E\u0D7D \u0D05\u0D24\u0D4D \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D41\u0D28\u0D4D\u0D28 \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28\u0D41\u0D2A\u0D4B\u0D15\u0D41\u0D02.

## \u0D2E\u0D7E\u0D1F\u0D4D\u0D1F\u0D3F-\u0D2B\u0D3E\u0D15\u0D4D\u0D1F\u0D7C \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B

MFA \u0D30\u0D23\u0D4D\u0D1F\u0D3E\u0D2E\u0D24\u0D4D \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D36\u0D15\u0D4D\u0D24\u0D3F \u0D15\u0D4D\u0D30\u0D2E\u0D24\u0D4D\u0D24\u0D3F\u0D7D:

1. **\u0D2A\u0D3E\u0D38\u0D4D\u0D15\u0D40\u0D15\u0D7E / FIDO2 \u0D39\u0D3E\u0D7C\u0D21\u0D4D\u200C\u0D35\u0D46\u0D2F\u0D7C \u0D15\u0D40\u0D15\u0D7E** \u2014 \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D2C\u0D28\u0D4D\u0D27\u0D3F\u0D24\u0D02, \u0D2B\u0D3F\u0D37\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D02.
2. **\u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D31\u0D4D\u0D31\u0D7C \u0D06\u0D2A\u0D4D\u0D2A\u0D4D \u0D15\u0D4B\u0D21\u0D41\u0D15\u0D7E (TOTP)** \u2014 \u0D28\u0D32\u0D4D\u0D32\u0D24\u0D4D, \u0D2A\u0D15\u0D4D\u0D37\u0D47 \u0D35\u0D4D\u0D2F\u0D3E\u0D1C \u0D38\u0D48\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D15\u0D4B\u0D21\u0D4D \u0D28\u0D7D\u0D15\u0D3E\u0D7B \u0D2A\u0D4D\u0D30\u0D47\u0D30\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02.
3. **SMS \u0D15\u0D4B\u0D21\u0D41\u0D15\u0D7E** \u2014 \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24\u0D24\u0D3F\u0D28\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D28\u0D32\u0D4D\u0D32\u0D24\u0D4D; SIM \u0D38\u0D4D\u0D35\u0D3E\u0D2A\u0D4D\u0D2A\u0D4D \u0D05\u0D2A\u0D15\u0D1F\u0D02.

## \u0D2E\u0D3E\u0D28\u0D47\u0D1C\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15

\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2E\u0D3E\u0D28\u0D47\u0D1C\u0D7C \u0D13\u0D30\u0D4B \u0D38\u0D48\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D41\u0D02 \u0D35\u0D4D\u0D2F\u0D24\u0D4D\u0D2F\u0D38\u0D4D\u0D24 \u0D31\u0D3E\u0D7B\u0D21\u0D02 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D4D\u0D15\u0D3F \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D13\u0D1F\u0D4D\u0D1F\u0D4B\u0D2B\u0D3F\u0D7D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D28\u0D40\u0D23\u0D4D\u0D1F \u0D2E\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D7C \u0D2A\u0D3E\u0D38\u0D4D\u0D2B\u0D4D\u0D30\u0D47\u0D38\u0D41\u0D02 MFA-\u0D2F\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D15\u0D7E \u0D1A\u0D3E\u0D31\u0D4D\u0D31\u0D4D \u0D1F\u0D42\u0D33\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D4B AI \u0D05\u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D4B \u0D37\u0D46\u0D7D \u0D39\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D31\u0D3F\u0D2F\u0D3F\u0D32\u0D4B \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D2A\u0D47\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D \u2014 \u0D08 \u0D06\u0D2A\u0D4D\u0D2A\u0D4D \u0D05\u0D35 \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D1A\u0D4B\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32.`,
            exerciseEn: "Move three accounts to a password manager, replace reused passwords with generated ones, and enable TOTP or passkeys on your email account first.",
            exerciseMl: "\u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D4D \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2E\u0D3E\u0D28\u0D47\u0D1C\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15, \u0D06\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D1A\u0D4D\u0D1A \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D15\u0D7E \u0D2A\u0D41\u0D24\u0D3F\u0D2F\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D3F\u0D7D TOTP \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D3E\u0D38\u0D4D\u0D15\u0D40 \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- Unique password per account, long passphrase\n- Prefer passkeys/TOTP over SMS\n- Never share passwords with tools or people",
            revisionMl: "- \u0D13\u0D30\u0D4B \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D3F\u0D28\u0D41\u0D02 \u0D35\u0D4D\u0D2F\u0D24\u0D4D\u0D2F\u0D38\u0D4D\u0D24, \u0D28\u0D40\u0D23\u0D4D\u0D1F \u0D2A\u0D3E\u0D38\u0D4D\u0D2B\u0D4D\u0D30\u0D47\u0D38\u0D4D\n- SMS-\u0D28\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D2A\u0D3E\u0D38\u0D4D\u0D15\u0D40/TOTP\n- \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D15\u0D7E \u0D1F\u0D42\u0D33\u0D41\u0D15\u0D33\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D30\u0D41\u0D24\u0D4D",
            minutes: 13
          },
          {
            slug: "patching-backups",
            titleEn: "Patching and backups that survive ransomware",
            titleMl: "\u0D31\u0D3E\u0D7B\u0D38\u0D02\u0D35\u0D46\u0D2F\u0D31\u0D3F\u0D28\u0D46 \u0D05\u0D24\u0D3F\u0D1C\u0D40\u0D35\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D3F\u0D02\u0D17\u0D41\u0D02 \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D41\u0D02",
            objectivesEn: "- Build a simple patch routine\n- Apply the 3-2-1 backup rule\n- Test a restore instead of assuming it works",
            objectivesMl: "- \u0D32\u0D33\u0D3F\u0D24\u0D2E\u0D3E\u0D2F \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D26\u0D3F\u0D28\u0D1A\u0D30\u0D4D\u0D2F \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- 3-2-1 \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D28\u0D3F\u0D2F\u0D2E\u0D02 \u0D2A\u0D4D\u0D30\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D31\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D15\u0D30\u0D41\u0D24\u0D3E\u0D24\u0D46 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Patching

Most successful intrusions use a vulnerability that already had a vendor fix. A workable routine for one person or a small team:

1. Enable automatic security updates for the OS, browser and runtime.
2. Subscribe to the security advisories of your main dependencies.
3. Patch internet-facing systems within days; patch internal systems monthly.
4. Keep a short inventory so you know what to patch. You cannot patch what you forgot.

## The 3-2-1 backup rule

Keep **3** copies of data, on **2** different media, with **1** off-site or offline. Ransomware encrypts what it can reach, so at least one copy must be offline or immutable.

## Test the restore

A backup that has never been restored is a hope, not a control. Every quarter, restore one file and one database into a scratch environment and record how long it took. That number is your real recovery time.

## Real defensive example

A design studio keeps nightly backups on the same NAS as their working files. Ransomware encrypts both. Because they also keep a monthly encrypted copy offline, they restore in a day instead of paying. The difference was one offline copy and a documented restore test.`,
            contentMl: `## \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D3F\u0D02\u0D17\u0D4D

\u0D35\u0D3F\u0D1C\u0D2F\u0D15\u0D30\u0D2E\u0D3E\u0D2F \u0D2E\u0D3F\u0D15\u0D4D\u0D15 \u0D15\u0D1F\u0D28\u0D4D\u0D28\u0D41\u0D15\u0D2F\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D35\u0D46\u0D23\u0D4D\u0D1F\u0D7C \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02 \u0D07\u0D31\u0D19\u0D4D\u0D19\u0D3F\u0D2F \u0D12\u0D30\u0D41 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D12\u0D30\u0D3E\u0D7E\u0D15\u0D4D\u0D15\u0D4B \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D1F\u0D40\u0D2E\u0D3F\u0D28\u0D4B \u0D09\u0D33\u0D4D\u0D33 \u0D26\u0D3F\u0D28\u0D1A\u0D30\u0D4D\u0D2F:

1. OS, \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D7C, \u0D31\u0D7A\u0D1F\u0D48\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D13\u0D1F\u0D4D\u0D1F\u0D4B\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D15\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15.
2. \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28 \u0D21\u0D3F\u0D2A\u0D4D\u0D2A\u0D7B\u0D21\u0D7B\u0D38\u0D3F\u0D15\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D05\u0D21\u0D4D\u0D35\u0D48\u0D38\u0D31\u0D3F\u0D15\u0D7E \u0D38\u0D2C\u0D4D\u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D48\u0D2C\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.
3. \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D7E \u0D26\u0D3F\u0D35\u0D38\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15; \u0D06\u0D28\u0D4D\u0D24\u0D30\u0D3F\u0D15 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D7E \u0D2E\u0D3E\u0D38\u0D02\u0D24\u0D4B\u0D31\u0D41\u0D02.
4. \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D07\u0D7B\u0D35\u0D46\u0D28\u0D4D\u0D31\u0D31\u0D3F \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D2E\u0D31\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32.

## 3-2-1 \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D28\u0D3F\u0D2F\u0D2E\u0D02

**3** \u0D2A\u0D15\u0D7C\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D7E, **2** \u0D35\u0D4D\u0D2F\u0D24\u0D4D\u0D2F\u0D38\u0D4D\u0D24 \u0D2E\u0D40\u0D21\u0D3F\u0D2F\u0D15\u0D33\u0D3F\u0D7D, **1** \u0D13\u0D2B\u0D4D\u200C\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D7B. \u0D31\u0D3E\u0D7B\u0D38\u0D02\u0D35\u0D46\u0D2F\u0D7C \u0D0E\u0D24\u0D4D\u0D24\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D46\u0D32\u0D4D\u0D32\u0D3E\u0D02 \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D02, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D12\u0D30\u0D41 \u0D2A\u0D15\u0D7C\u0D2A\u0D4D\u0D2A\u0D4D \u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D7B/\u0D07\u0D2E\u0D4D\u0D2E\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D2C\u0D3F\u0D7E \u0D06\u0D2F\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02.

## \u0D31\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15

\u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D31\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D4D\u0D24 \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D2A\u0D4D\u0D30\u0D24\u0D40\u0D15\u0D4D\u0D37\u0D2F\u0D3E\u0D23\u0D4D, \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D2E\u0D32\u0D4D\u0D32. \u0D13\u0D30\u0D4B \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D4D \u0D2E\u0D3E\u0D38\u0D24\u0D4D\u0D24\u0D3F\u0D32\u0D41\u0D02 \u0D12\u0D30\u0D41 \u0D2B\u0D2F\u0D32\u0D41\u0D02 \u0D12\u0D30\u0D41 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D41\u0D02 \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D0E\u0D7B\u0D35\u0D2F\u0D4B\u0D7A\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D31\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D38\u0D2E\u0D2F\u0D02 \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15. \u0D05\u0D24\u0D3E\u0D23\u0D4D \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D35\u0D31\u0D3F \u0D38\u0D2E\u0D2F\u0D02.`,
            exerciseEn: "Write your own patch schedule and backup plan in five lines. Then restore one file from a backup and time it.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D37\u0D46\u0D21\u0D4D\u0D2F\u0D42\u0D33\u0D41\u0D02 \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D2A\u0D4D\u0D32\u0D3E\u0D28\u0D41\u0D02 \u0D05\u0D1E\u0D4D\u0D1A\u0D4D \u0D35\u0D30\u0D3F\u0D15\u0D33\u0D3F\u0D7D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15. \u0D12\u0D30\u0D41 \u0D2B\u0D2F\u0D7D \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D31\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D38\u0D2E\u0D2F\u0D02 \u0D15\u0D41\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- Patch what is reachable first\n- 3-2-1 with one offline/immutable copy\n- Restore tests turn backups into real controls",
            revisionMl: "- \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D0E\u0D24\u0D4D\u0D24\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\n- 3-2-1, \u0D12\u0D30\u0D41 \u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D2A\u0D15\u0D7C\u0D2A\u0D4D\u0D2A\u0D4D \u0D28\u0D3F\u0D7C\u0D2C\u0D28\u0D4D\u0D27\u0D02\n- \u0D31\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D3F\u0D28\u0D46 \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41",
            minutes: 12
          }
        ]
      },
      {
        titleEn: "Legal and ethical foundations",
        titleMl: "\u0D28\u0D3F\u0D2F\u0D2E\u0D2A\u0D30\u0D35\u0D41\u0D02 \u0D27\u0D3E\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D35\u0D41\u0D2E\u0D3E\u0D2F \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D02",
        summaryEn: "The line between learning and breaking the law.",
        summaryMl: "\u0D2A\u0D20\u0D28\u0D35\u0D41\u0D02 \u0D28\u0D3F\u0D2F\u0D2E\u0D32\u0D02\u0D18\u0D28\u0D35\u0D41\u0D02 \u0D24\u0D2E\u0D4D\u0D2E\u0D3F\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D35\u0D4D.",
        lessons: [
          {
            slug: "authorization-scope",
            titleEn: "Authorisation, scope and the law",
            titleMl: "\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F, \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D, \u0D28\u0D3F\u0D2F\u0D2E\u0D02",
            objectivesEn: "- Explain why written authorisation is required\n- Define in-scope and out-of-scope targets\n- Recognise the legal risk of scanning without permission",
            objectivesMl: "- \u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D35\u0D47\u0D23\u0D2E\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D09\u0D33\u0D4D\u0D33\u0D24\u0D41\u0D02 \u0D2A\u0D41\u0D31\u0D24\u0D4D\u0D24\u0D41\u0D33\u0D4D\u0D33\u0D24\u0D41\u0D2E\u0D3E\u0D2F \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E \u0D28\u0D3F\u0D7C\u0D35\u0D1A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D38\u0D4D\u0D15\u0D3E\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D28\u0D3F\u0D2F\u0D2E\u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D24 \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D41\u0D15",
            contentEn: `## Permission comes first

Security testing without permission is not "research"; in most jurisdictions it is unauthorised access, even if you only read a banner. India's IT Act 2000 (sections 43 and 66), the US CFAA, and the UK Computer Misuse Act all criminalise access to systems without authorisation. Penalties can include prison and heavy fines.

A valid engagement has:

- A **written agreement** (contract, rules of engagement, or a bug bounty policy that explicitly covers your target).
- A **scope list**: exact domains, IP ranges, accounts and test types allowed.
- **Out-of-scope** items: third-party services, production data, denial-of-service, social engineering.
- **Contacts and escalation** if you find something critical.
- **Data handling rules**: what you may store, and when you must delete it.

## Safer learning path

Practise on systems built for it: this app's labs and CTF, OWASP Juice Shop, DVWA, PortSwigger Web Security Academy, TryHackMe, Hack The Box. These give you realistic mistakes without legal risk.

## If you find a real vulnerability

Stop testing. Do not download data. Report through the vendor's security contact or a coordinated disclosure programme. Give a clear reproduction, impact and suggested fix \u2014 and agree a disclosure date.`,
            contentMl: `## \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F

\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 "\u0D17\u0D35\u0D47\u0D37\u0D23\u0D02" \u0D05\u0D32\u0D4D\u0D32; \u0D2E\u0D3F\u0D15\u0D4D\u0D15 \u0D30\u0D3E\u0D1C\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D32\u0D41\u0D02 \u0D05\u0D24\u0D4D \u0D05\u0D28\u0D27\u0D3F\u0D15\u0D43\u0D24 \u0D2A\u0D4D\u0D30\u0D35\u0D47\u0D36\u0D28\u0D2E\u0D3E\u0D23\u0D4D, \u0D2C\u0D3E\u0D28\u0D7C \u0D35\u0D3E\u0D2F\u0D3F\u0D1A\u0D4D\u0D1A\u0D3E\u0D7D \u0D2A\u0D4B\u0D32\u0D41\u0D02. \u0D07\u0D28\u0D4D\u0D24\u0D4D\u0D2F\u0D2F\u0D41\u0D1F\u0D46 IT Act 2000 (\u0D35\u0D15\u0D41\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D7E 43, 66), US CFAA, UK Computer Misuse Act \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D3F\u0D28\u0D46 \u0D15\u0D41\u0D31\u0D4D\u0D31\u0D15\u0D30\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D24\u0D1F\u0D35\u0D41\u0D02 \u0D35\u0D32\u0D3F\u0D2F \u0D2A\u0D3F\u0D34\u0D2F\u0D41\u0D02 \u0D32\u0D2D\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02.

\u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D2F \u0D0E\u0D7B\u0D17\u0D47\u0D1C\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D3F\u0D7D \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D47\u0D23\u0D4D\u0D1F\u0D24\u0D4D:

- **\u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D15\u0D30\u0D3E\u0D7C** (\u0D15\u0D30\u0D3E\u0D7C, rules of engagement, \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D46 \u0D35\u0D4D\u0D2F\u0D15\u0D4D\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D09\u0D7E\u0D15\u0D4D\u0D15\u0D4A\u0D33\u0D4D\u0D33\u0D41\u0D28\u0D4D\u0D28 \u0D2C\u0D17\u0D4D \u0D2C\u0D57\u0D23\u0D4D\u0D1F\u0D3F \u0D2A\u0D4B\u0D33\u0D3F\u0D38\u0D3F).
- **\u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D**: \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D41\u0D15\u0D7E, IP \u0D36\u0D4D\u0D30\u0D47\u0D23\u0D3F\u0D15\u0D7E, \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E, \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D1A\u0D4D\u0D1A \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D24\u0D30\u0D19\u0D4D\u0D19\u0D7E.
- **\u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D3F\u0D28\u0D4D \u0D2A\u0D41\u0D31\u0D24\u0D4D\u0D24\u0D4D**: \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D3E\u0D02 \u0D15\u0D15\u0D4D\u0D37\u0D3F \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D7E, \u0D2A\u0D4D\u0D30\u0D4A\u0D21\u0D15\u0D4D\u0D37\u0D7B \u0D21\u0D3E\u0D31\u0D4D\u0D31, DoS, \u0D38\u0D4B\u0D37\u0D4D\u0D2F\u0D7D \u0D0E\u0D7B\u0D1C\u0D3F\u0D28\u0D40\u0D2F\u0D31\u0D3F\u0D02\u0D17\u0D4D.
- **\u0D2C\u0D28\u0D4D\u0D27\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D35\u0D34\u0D3F**, \u0D17\u0D41\u0D30\u0D41\u0D24\u0D30\u0D2E\u0D3E\u0D2F\u0D24\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3E\u0D7D.
- **\u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D15\u0D48\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D28\u0D3F\u0D2F\u0D2E\u0D19\u0D4D\u0D19\u0D7E**: \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02, \u0D0E\u0D2A\u0D4D\u0D2A\u0D4B\u0D7E \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D23\u0D02.

## \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D2A\u0D20\u0D28 \u0D35\u0D34\u0D3F

\u0D07\u0D24\u0D3F\u0D28\u0D3E\u0D2F\u0D3F \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D1A\u0D4D\u0D1A \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D2A\u0D30\u0D3F\u0D36\u0D40\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: \u0D08 \u0D06\u0D2A\u0D4D\u0D2A\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D32\u0D3E\u0D2C\u0D41\u0D15\u0D33\u0D41\u0D02 CTF-\u0D09\u0D02, OWASP Juice Shop, DVWA, PortSwigger Web Security Academy, TryHackMe, Hack The Box.

## \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3E\u0D7D

\u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15. \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D21\u0D57\u0D7A\u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D. \u0D35\u0D46\u0D23\u0D4D\u0D1F\u0D31\u0D41\u0D1F\u0D46 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D15\u0D4B\u0D7A\u0D1F\u0D3E\u0D15\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D35\u0D34\u0D3F \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15. \u0D2A\u0D41\u0D28\u0D7C\u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3E\u0D23 \u0D18\u0D1F\u0D4D\u0D1F\u0D19\u0D4D\u0D19\u0D7E, \u0D06\u0D18\u0D3E\u0D24\u0D02, \u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D3F\u0D1A\u0D4D\u0D1A \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D28\u0D7D\u0D15\u0D41\u0D15.`,
            exerciseEn: "Write a one-page rules-of-engagement template for testing your own home lab: scope, allowed tests, prohibited actions, contacts and data deletion date.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D39\u0D4B\u0D02 \u0D32\u0D3E\u0D2C\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D12\u0D30\u0D41 \u0D2A\u0D47\u0D1C\u0D4D rules-of-engagement \u0D1F\u0D46\u0D02\u0D2A\u0D4D\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15: \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D, \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D1A\u0D4D\u0D1A \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E, \u0D35\u0D3F\u0D32\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D19\u0D4D\u0D19\u0D7E, \u0D15\u0D4B\u0D7A\u0D1F\u0D3E\u0D15\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E, \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D24\u0D40\u0D2F\u0D24\u0D3F.",
            revisionEn: "- No written permission = no testing\n- Scope defines targets, methods and data handling\n- Practice only on legal lab environments",
            revisionMl: "- \u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D07\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28\u0D2F\u0D3F\u0D32\u0D4D\u0D32\n- \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D30\u0D40\u0D24\u0D3F\u0D15\u0D33\u0D41\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D15\u0D48\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D35\u0D41\u0D02 \u0D28\u0D3F\u0D7C\u0D35\u0D1A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41\n- \u0D28\u0D3F\u0D2F\u0D2E\u0D2A\u0D30\u0D2E\u0D3E\u0D2F \u0D32\u0D3E\u0D2C\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D40\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            minutes: 15
          }
        ]
      }
    ],
    quiz: {
      titleEn: "Foundations assessment",
      titleMl: "\u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28 \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D02",
      passScore: 70,
      questions: [
        {
          promptEn: "A backup becomes unreadable because of a disk failure. Which CIA property is affected?",
          promptMl: "\u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D4D \u0D24\u0D15\u0D30\u0D3E\u0D7C \u0D2E\u0D42\u0D32\u0D02 \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32. \u0D0F\u0D24\u0D4D CIA \u0D17\u0D41\u0D23\u0D24\u0D4D\u0D24\u0D46\u0D2F\u0D3E\u0D23\u0D4D \u0D2C\u0D3E\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D?",
          optionsEn: ["Confidentiality", "Availability", "Integrity", "None of them"],
          optionsMl: ["\u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D24", "\u0D32\u0D2D\u0D4D\u0D2F\u0D24", "\u0D38\u0D2E\u0D17\u0D4D\u0D30\u0D24", "\u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D32\u0D4D\u0D32"],
          correctIndex: 1,
          explanationEn: "Legitimate users cannot reach the data, so availability is affected.",
          explanationMl: "\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D32\u0D2D\u0D4D\u0D2F\u0D2E\u0D32\u0D4D\u0D32, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D32\u0D2D\u0D4D\u0D2F\u0D24 \u0D2C\u0D3E\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "Which factor most reduces risk without new tools?",
          promptMl: "\u0D2A\u0D41\u0D24\u0D3F\u0D2F \u0D1F\u0D42\u0D33\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D31\u0D3F\u0D38\u0D4D\u0D15\u0D4D \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D15\u0D41\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D0E\u0D28\u0D4D\u0D24\u0D4D?",
          optionsEn: ["Buying a bigger firewall", "Removing an unused internet-facing service", "Hiring an auditor", "Changing the logo"],
          optionsMl: ["\u0D35\u0D32\u0D3F\u0D2F \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D35\u0D3E\u0D19\u0D4D\u0D19\u0D41\u0D15", "\u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D13\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D7C \u0D28\u0D3F\u0D2F\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D32\u0D4B\u0D17\u0D4B \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15"],
          correctIndex: 1,
          explanationEn: "A service that does not exist cannot be exploited.",
          explanationMl: "\u0D28\u0D3F\u0D32\u0D35\u0D3F\u0D32\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D3F\u0D28\u0D46 \u0D1A\u0D42\u0D37\u0D23\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32."
        },
        {
          promptEn: "Which MFA method is most resistant to phishing?",
          promptMl: "\u0D0F\u0D24\u0D4D MFA \u0D30\u0D40\u0D24\u0D3F\u0D2F\u0D3E\u0D23\u0D4D \u0D2B\u0D3F\u0D37\u0D3F\u0D02\u0D17\u0D3F\u0D28\u0D46 \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D?",
          optionsEn: ["SMS code", "Email code", "FIDO2 passkey", "Security question"],
          optionsMl: ["SMS \u0D15\u0D4B\u0D21\u0D4D", "\u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D15\u0D4B\u0D21\u0D4D", "FIDO2 \u0D2A\u0D3E\u0D38\u0D4D\u0D15\u0D40", "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D02"],
          correctIndex: 2,
          explanationEn: "Passkeys are bound to the real domain and cannot be replayed on a fake site.",
          explanationMl: "\u0D2A\u0D3E\u0D38\u0D4D\u0D15\u0D40\u0D15\u0D7E \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D2C\u0D28\u0D4D\u0D27\u0D3F\u0D24\u0D2E\u0D3E\u0D23\u0D4D, \u0D35\u0D4D\u0D2F\u0D3E\u0D1C \u0D38\u0D48\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D2A\u0D41\u0D28\u0D30\u0D41\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32."
        },
        {
          promptEn: 'What does the "1" in the 3-2-1 backup rule mean?',
          promptMl: '3-2-1 \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D \u0D28\u0D3F\u0D2F\u0D2E\u0D24\u0D4D\u0D24\u0D3F\u0D32\u0D46 "1" \u0D0E\u0D28\u0D4D\u0D24\u0D3E\u0D23\u0D4D \u0D05\u0D7C\u0D24\u0D4D\u0D25\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D?',
          optionsEn: ["One backup per day", "One off-site or offline copy", "One administrator", "One encryption key"],
          optionsMl: ["\u0D26\u0D3F\u0D35\u0D38\u0D02 \u0D12\u0D30\u0D41 \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D", "\u0D12\u0D30\u0D41 \u0D13\u0D2B\u0D4D\u200C\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D/\u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D2A\u0D15\u0D7C\u0D2A\u0D4D\u0D2A\u0D4D", "\u0D12\u0D30\u0D41 \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B", "\u0D12\u0D30\u0D41 \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D37\u0D7B \u0D15\u0D40"],
          correctIndex: 1,
          explanationEn: "At least one copy must be separated so ransomware cannot reach it.",
          explanationMl: "\u0D31\u0D3E\u0D7B\u0D38\u0D02\u0D35\u0D46\u0D2F\u0D7C \u0D0E\u0D24\u0D4D\u0D24\u0D3E\u0D24\u0D4D\u0D24 \u0D35\u0D3F\u0D27\u0D02 \u0D12\u0D30\u0D41 \u0D2A\u0D15\u0D7C\u0D2A\u0D4D\u0D2A\u0D4D \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02."
        },
        {
          promptEn: "You find a vulnerability in a public website. What is the correct first action?",
          promptMl: "\u0D12\u0D30\u0D41 \u0D2A\u0D4A\u0D24\u0D41 \u0D35\u0D46\u0D2C\u0D4D\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F. \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F \u0D06\u0D26\u0D4D\u0D2F \u0D28\u0D1F\u0D2A\u0D1F\u0D3F \u0D0E\u0D28\u0D4D\u0D24\u0D4D?",
          optionsEn: ["Exploit it to confirm impact", "Stop testing and report through the vendor contact", "Post it publicly", "Share the data with friends"],
          optionsMl: ["\u0D06\u0D18\u0D3E\u0D24\u0D02 \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D1A\u0D42\u0D37\u0D23\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15", "\u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D3F \u0D35\u0D46\u0D23\u0D4D\u0D1F\u0D7C \u0D15\u0D4B\u0D7A\u0D1F\u0D3E\u0D15\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15", "\u0D2A\u0D4A\u0D24\u0D41\u0D35\u0D3E\u0D2F\u0D3F \u0D2A\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15", "\u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D38\u0D41\u0D39\u0D43\u0D24\u0D4D\u0D24\u0D41\u0D15\u0D4D\u0D15\u0D33\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D41\u0D15"],
          correctIndex: 1,
          explanationEn: "Stop, avoid accessing data, and use coordinated disclosure.",
          explanationMl: "\u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15, \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D, \u0D15\u0D4B\u0D7C\u0D21\u0D3F\u0D28\u0D47\u0D31\u0D4D\u0D31\u0D21\u0D4D \u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D4D\u0D32\u0D4B\u0D37\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
        }
      ]
    }
  },
  {
    slug: "linux-termux",
    level: "beginner",
    titleEn: "Linux & Termux Essentials",
    titleMl: "Linux & Termux \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D19\u0D4D\u0D19\u0D7E",
    summaryEn: "Work confidently in a Linux shell on a laptop or an Android phone.",
    summaryMl: "\u0D32\u0D3E\u0D2A\u0D4D\u200C\u0D1F\u0D4B\u0D2A\u0D4D\u0D2A\u0D3F\u0D32\u0D4B Android \u0D2B\u0D4B\u0D23\u0D3F\u0D32\u0D4B Linux \u0D37\u0D46\u0D32\u0D4D\u0D32\u0D3F\u0D7D \u0D06\u0D24\u0D4D\u0D2E\u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D3E\u0D38\u0D24\u0D4D\u0D24\u0D4B\u0D1F\u0D46 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    icon: "terminal",
    orderIndex: 2,
    modules: [
      {
        titleEn: "Shell fundamentals",
        titleMl: "\u0D37\u0D46\u0D7D \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D19\u0D4D\u0D19\u0D7E",
        summaryEn: "Files, permissions and processes.",
        summaryMl: "\u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E, \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E, \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D41\u0D15\u0D7E.",
        lessons: [
          {
            slug: "filesystem",
            titleEn: "Filesystem and navigation",
            titleMl: "\u0D2B\u0D2F\u0D7D \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D28\u0D3E\u0D35\u0D3F\u0D17\u0D47\u0D37\u0D28\u0D41\u0D02",
            objectivesEn: "- Move around the filesystem with confidence\n- Read absolute and relative paths\n- Use ls, cd, pwd, mkdir, cp, mv and rm safely",
            objectivesMl: "- \u0D2B\u0D2F\u0D7D \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D06\u0D24\u0D4D\u0D2E\u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D3E\u0D38\u0D24\u0D4D\u0D24\u0D4B\u0D1F\u0D46 \u0D28\u0D40\u0D19\u0D4D\u0D19\u0D41\u0D15\n- \u0D05\u0D2C\u0D4D\u0D38\u0D32\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D4D, \u0D31\u0D3F\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D40\u0D35\u0D4D \u0D2A\u0D3E\u0D24\u0D15\u0D7E \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- ls, cd, pwd, mkdir, cp, mv, rm \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Everything is a path

Linux organises files in one tree starting at \`/\`. Your home directory is \`/home/USER\` on desktop Linux and \`/data/data/com.termux/files/home\` in Termux, abbreviated as \`~\`.

\`\`\`bash
pwd                 # where am I?
ls -la              # what is here, including hidden files?
cd ~/projects       # change directory
mkdir -p lab/notes  # create nested folders
\`\`\`

Absolute paths start with \`/\`; relative paths depend on your current directory. \`..\` means parent, \`.\` means here.

## Copy, move, delete

\`\`\`bash
cp report.txt backup-report.txt
mv draft.md docs/draft.md
rm -i old-file.txt      # ask before deleting
\`\`\`

\`rm\` has no trash can. Prefer \`rm -i\` while learning, and never run \`rm -rf\` on a path you have not printed with \`pwd\` and \`ls\` first. Tab completion is your friend: it prevents typos that delete the wrong thing.`,
            contentMl: `## \u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D02 \u0D12\u0D30\u0D41 \u0D2A\u0D3E\u0D24\u0D2F\u0D3E\u0D23\u0D4D

Linux \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D33\u0D41\u0D02 \`/\`-\u0D7D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D41\u0D28\u0D4D\u0D28 \u0D12\u0D30\u0D41 \u0D35\u0D43\u0D15\u0D4D\u0D37\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D21\u0D46\u0D38\u0D4D\u0D15\u0D4D\u0D1F\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D Linux-\u0D7D \u0D39\u0D4B\u0D02 \`/home/USER\`, Termux-\u0D7D \`/data/data/com.termux/files/home\` \u2014 \u0D1A\u0D41\u0D30\u0D41\u0D15\u0D4D\u0D15\u0D24\u0D4D\u0D24\u0D3F\u0D7D \`~\`.

\`\`\`bash
pwd                 # \u0D1E\u0D3E\u0D7B \u0D0E\u0D35\u0D3F\u0D1F\u0D46?
ls -la              # \u0D2E\u0D31\u0D1E\u0D4D\u0D1E \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D09\u0D7E\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D46 \u0D0E\u0D28\u0D4D\u0D24\u0D46\u0D32\u0D4D\u0D32\u0D3E\u0D02?
cd ~/projects       # \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15
mkdir -p lab/notes  # \u0D28\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D21\u0D4D \u0D2B\u0D4B\u0D7E\u0D21\u0D31\u0D41\u0D15\u0D7E
\`\`\`

\u0D05\u0D2C\u0D4D\u0D38\u0D32\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D2A\u0D3E\u0D24 \`/\`-\u0D7D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D41\u0D28\u0D4D\u0D28\u0D41; \u0D31\u0D3F\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D40\u0D35\u0D4D \u0D2A\u0D3E\u0D24 \u0D28\u0D3F\u0D32\u0D35\u0D3F\u0D32\u0D46 \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F\u0D2F\u0D46 \u0D06\u0D36\u0D4D\u0D30\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \`..\` \u0D2E\u0D3E\u0D24\u0D3E\u0D35\u0D4D, \`.\` \u0D07\u0D35\u0D3F\u0D1F\u0D46.

## \u0D2A\u0D15\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15, \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15

\`\`\`bash
cp report.txt backup-report.txt
mv draft.md docs/draft.md
rm -i old-file.txt      # \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D1A\u0D4B\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02
\`\`\`

\`rm\`-\u0D28\u0D4D \u0D1F\u0D4D\u0D30\u0D3E\u0D37\u0D4D \u0D15\u0D3E\u0D28\u0D3F\u0D32\u0D4D\u0D32. \u0D2A\u0D20\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E \`rm -i\` \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \`pwd\`\u0D2F\u0D41\u0D02 \`ls\`\u0D09\u0D02 \u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D2A\u0D3E\u0D24\u0D2F\u0D3F\u0D7D \`rm -rf\` \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D. Tab \u0D15\u0D2E\u0D4D\u0D2A\u0D4D\u0D32\u0D40\u0D37\u0D7B \u0D1F\u0D48\u0D2A\u0D4D\u0D2A\u0D4B \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41.`,
            exerciseEn: "Create ~/lab, add two files, rename one, copy the other into a subfolder, then delete only one of them using rm -i.",
            exerciseMl: "~/lab \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D30\u0D23\u0D4D\u0D1F\u0D4D \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D12\u0D28\u0D4D\u0D28\u0D4D \u0D2A\u0D47\u0D30\u0D41\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15, \u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D28\u0D4D\u0D28\u0D4D \u0D38\u0D2C\u0D4D\u0D2B\u0D4B\u0D7E\u0D21\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D15\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15, rm -i \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D12\u0D28\u0D4D\u0D28\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- One tree rooted at /\n- ~ is your home directory\n- rm has no undo; verify paths first",
            revisionMl: "- /-\u0D7D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D41\u0D28\u0D4D\u0D28 \u0D12\u0D30\u0D41 \u0D35\u0D43\u0D15\u0D4D\u0D37\u0D02\n- ~ \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D39\u0D4B\u0D02 \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F\n- rm-\u0D28\u0D4D \u0D05\u0D7A\u0D21\u0D41 \u0D07\u0D32\u0D4D\u0D32; \u0D2A\u0D3E\u0D24 \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            minutes: 14
          },
          {
            slug: "permissions",
            titleEn: "Permissions and ownership",
            titleMl: "\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D33\u0D41\u0D02 \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24\u0D2F\u0D41\u0D02",
            objectivesEn: '- Read rwx permissions\n- Convert between symbolic and numeric modes\n- Fix a "permission denied" safely',
            objectivesMl: '- rwx \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D38\u0D3F\u0D02\u0D2C\u0D4B\u0D33\u0D3F\u0D15\u0D4D, \u0D38\u0D02\u0D16\u0D4D\u0D2F\u0D3E \u0D2E\u0D4B\u0D21\u0D41\u0D15\u0D7E \u0D2A\u0D30\u0D38\u0D4D\u0D2A\u0D30\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15\n- "permission denied" \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D2A\u0D30\u0D3F\u0D39\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15',
            contentEn: `## Reading permissions

\`ls -l\` shows something like \`-rw-r-----\`. The first character is the type (\`-\` file, \`d\` directory). Then three groups of three: owner, group, others. \`r\` = read (4), \`w\` = write (2), \`x\` = execute (1).

\`640\` means owner read+write (4+2), group read (4), others nothing.

\`\`\`bash
chmod 600 ~/.ssh/id_ed25519   # private key: owner only
chmod 755 deploy.sh           # script everyone can run
chmod +x health-check.sh      # add execute for all
\`\`\`

## Directories

For a directory, \`x\` means "can enter/traverse" and \`r\` means "can list". A directory with \`r\` but no \`x\` is nearly useless.

## Fixing permission denied

Check three things in order:

1. **Who owns it?** \`ls -l\` \u2014 if root owns your project files, fix ownership with \`sudo chown -R $USER:$USER folder\`.
2. **Do you need to write?** Add only the permission you need.
3. **Never use 777.** It lets every local process modify the file. Prefer group ownership plus 640/750.

For scripts and services, run them as a dedicated low-privilege user instead of root.`,
            contentMl: `## \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15

\`ls -l\` \`-rw-r-----\` \u0D2A\u0D4B\u0D32\u0D46 \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D06\u0D26\u0D4D\u0D2F \u0D05\u0D15\u0D4D\u0D37\u0D30\u0D02 \u0D24\u0D30\u0D02 (\`-\` \u0D2B\u0D2F\u0D7D, \`d\` \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F). \u0D2A\u0D3F\u0D28\u0D4D\u0D28\u0D46 \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D4D \u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D7E: \u0D09\u0D1F\u0D2E, \u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D4D, \u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C. \`r\` = \u0D35\u0D3E\u0D2F\u0D28 (4), \`w\` = \u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D (2), \`x\` = \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D4D (1).

\`640\` \u0D0E\u0D28\u0D4D\u0D28\u0D3E\u0D7D \u0D09\u0D1F\u0D2E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D3E\u0D2F\u0D28+\u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D, \u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D3F\u0D28\u0D4D \u0D35\u0D3E\u0D2F\u0D28, \u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32.

\`\`\`bash
chmod 600 ~/.ssh/id_ed25519   # \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D15\u0D40: \u0D09\u0D1F\u0D2E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02
chmod 755 deploy.sh           # \u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D
chmod +x health-check.sh      # \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15
\`\`\`

## \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F\u0D15\u0D7E

\u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F\u0D2F\u0D3F\u0D7D \`x\` \u0D0E\u0D28\u0D4D\u0D28\u0D3E\u0D7D "\u0D05\u0D15\u0D24\u0D4D\u0D24\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D4B\u0D15\u0D3E\u0D02", \`r\` \u0D0E\u0D28\u0D4D\u0D28\u0D3E\u0D7D "\u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02". \`r\` \u0D09\u0D23\u0D4D\u0D1F\u0D4D \`x\` \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D36\u0D42\u0D28\u0D4D\u0D2F\u0D2E\u0D3E\u0D23\u0D4D.

## permission denied \u0D2A\u0D30\u0D3F\u0D39\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15

\u0D15\u0D4D\u0D30\u0D2E\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D4D \u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E:

1. **\u0D09\u0D1F\u0D2E \u0D06\u0D30\u0D4D?** \`ls -l\` \u2014 \u0D2A\u0D4D\u0D30\u0D4B\u0D1C\u0D15\u0D4D\u0D1F\u0D4D \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E root-\u0D28\u0D4D\u0D31\u0D46\u0D24\u0D3E\u0D23\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \`sudo chown -R $USER:$USER folder\`.
2. **\u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D \u0D35\u0D47\u0D23\u0D4B?** \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D15.
3. **777 \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D.** \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D3F\u0D28\u0D41\u0D02 \u0D2B\u0D2F\u0D7D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D28\u0D3E\u0D15\u0D41\u0D02. \u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D4D \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24\u0D2F\u0D41\u0D02 640/750-\u0D09\u0D02 \u0D24\u0D3F\u0D30\u0D1E\u0D4D\u0D1E\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D15.`,
            exerciseEn: "Create a script file, run it (it fails), then make it executable with chmod +x and run it again. Note the exact error message before the fix.",
            exerciseMl: "\u0D12\u0D30\u0D41 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2B\u0D2F\u0D7D \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15 (\u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D02), `chmod +x` \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D2C\u0D3F\u0D7E \u0D06\u0D15\u0D4D\u0D15\u0D3F \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D3F\u0D36\u0D15\u0D4D \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15.",
            revisionEn: "- r=4, w=2, x=1; groups are owner/group/other\n- 600 for secrets, 750 for shared folders\n- chown fixes ownership, chmod fixes mode",
            revisionMl: "- r=4, w=2, x=1; \u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D7E \u0D09\u0D1F\u0D2E/\u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D4D/\u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C\n- \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D 600, \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D2B\u0D4B\u0D7E\u0D21\u0D31\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D 750\n- \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24 chown, \u0D2E\u0D4B\u0D21\u0D4D chmod",
            minutes: 15
          }
        ]
      },
      {
        titleEn: "Termux on Android",
        titleMl: "Android-\u0D7D Termux",
        summaryEn: "A real Linux environment in your pocket, set up correctly.",
        summaryMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D15\u0D48\u0D2F\u0D3F\u0D7D \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 Linux \u0D2A\u0D30\u0D3F\u0D38\u0D4D\u0D25\u0D3F\u0D24\u0D3F, \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F\u0D3F \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02.",
        lessons: [
          {
            slug: "termux-setup",
            titleEn: "Termux installation and setup",
            titleMl: "Termux \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D33\u0D47\u0D37\u0D28\u0D41\u0D02 \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D35\u0D41\u0D02",
            objectivesEn: "- Install Termux from the correct source\n- Update packages and grant storage access\n- Explain Android sandbox limits",
            objectivesMl: "- \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F \u0D09\u0D31\u0D35\u0D3F\u0D1F\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D Termux \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\n- \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D31\u0D47\u0D1C\u0D4D \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D15\n- Android \u0D38\u0D3E\u0D7B\u0D21\u0D4D\u0D2C\u0D4B\u0D15\u0D4D\u0D38\u0D4D \u0D2A\u0D30\u0D3F\u0D27\u0D3F\u0D15\u0D7E \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Install from F-Droid or GitHub

The Play Store build is deprecated and broken. Install the F-Droid build, or the GitHub release APK. After installing:

\`\`\`bash
pkg update && pkg upgrade -y
termux-setup-storage
pkg install python git nano -y
python --version
\`\`\`

\`termux-setup-storage\` creates \`~/storage/shared\`, which maps to Android shared storage. Without it, writes to \`/storage/emulated/0\` fail with permission denied.

## What Android will not allow

Termux is a normal Android app. It cannot:

- bind to ports below 1024 without root,
- modify system partitions,
- run a kernel module,
- capture other apps' traffic.

That is a security feature, not a bug. Use Termux for learning Python, Git, SSH and shell scripting; use a rooted test device or a virtual machine only for legitimate lab work you own.

## Keep it healthy

Run \`pkg update\` weekly, install only packages you need, and never pipe a random install script from the internet into \`bash\`. Read what a script does first.`,
            contentMl: `## F-Droid \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D GitHub-\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15

Play Store \u0D2A\u0D24\u0D3F\u0D2A\u0D4D\u0D2A\u0D4D \u0D09\u0D2A\u0D47\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D24\u0D41\u0D02 \u0D24\u0D15\u0D7C\u0D28\u0D4D\u0D28\u0D24\u0D41\u0D2E\u0D3E\u0D23\u0D4D. F-Droid \u0D2C\u0D3F\u0D7D\u0D21\u0D4B GitHub \u0D31\u0D3F\u0D32\u0D40\u0D38\u0D4D APK-\u0D2F\u0D4B \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15. \u0D36\u0D47\u0D37\u0D02:

\`\`\`bash
pkg update && pkg upgrade -y
termux-setup-storage
pkg install python git nano -y
python --version
\`\`\`

\`termux-setup-storage\` \`~/storage/shared\` \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D05\u0D24\u0D3E\u0D23\u0D4D Android \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D31\u0D47\u0D1C\u0D4D. \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \`/storage/emulated/0\`-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D permission denied \u0D06\u0D15\u0D41\u0D02.

## Android \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24\u0D24\u0D4D

Termux \u0D12\u0D30\u0D41 \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 Android \u0D06\u0D2A\u0D4D\u0D2A\u0D3E\u0D23\u0D4D. \u0D07\u0D35 \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D2E\u0D32\u0D4D\u0D32:

- \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 1024-\u0D7D \u0D24\u0D3E\u0D34\u0D46\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D2C\u0D48\u0D7B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15,
- \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D2A\u0D3E\u0D7C\u0D1F\u0D4D\u0D1F\u0D40\u0D37\u0D28\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15,
- \u0D15\u0D47\u0D7C\u0D23\u0D7D \u0D2E\u0D4A\u0D21\u0D4D\u0D2F\u0D42\u0D7E \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15,
- \u0D2E\u0D31\u0D4D\u0D31\u0D4D \u0D06\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D33\u0D41\u0D1F\u0D46 \u0D1F\u0D4D\u0D30\u0D3E\u0D2B\u0D3F\u0D15\u0D4D \u0D15\u0D4D\u0D2F\u0D3E\u0D2A\u0D4D\u0D1A\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.

\u0D07\u0D24\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D38\u0D35\u0D3F\u0D36\u0D47\u0D37\u0D24\u0D2F\u0D3E\u0D23\u0D4D, \u0D28\u0D4D\u0D2F\u0D42\u0D28\u0D24\u0D2F\u0D32\u0D4D\u0D32. Python, Git, SSH, \u0D37\u0D46\u0D7D \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D20\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B Termux \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.`,
            exerciseEn: "Install Termux from F-Droid, update packages, create a Python file that prints your name, and run it. Then explain in one sentence why port 80 binding fails.",
            exerciseMl: "F-Droid-\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D Termux \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D2A\u0D47\u0D30\u0D4D \u0D2A\u0D4D\u0D30\u0D3F\u0D28\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28 Python \u0D2B\u0D2F\u0D7D \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D 80 \u0D2C\u0D48\u0D7B\u0D21\u0D4D \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41 \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D12\u0D30\u0D41 \u0D35\u0D3E\u0D15\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15.",
            revisionEn: "- Use F-Droid, not Play Store\n- termux-setup-storage for shared files\n- Unprivileged by design: no low ports, no system writes",
            revisionMl: "- Play Store \u0D05\u0D32\u0D4D\u0D32, F-Droid\n- \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D termux-setup-storage\n- \u0D38\u0D4D\u0D35\u0D24\u0D47 \u0D05\u0D7A\u0D2A\u0D4D\u0D30\u0D3F\u0D35\u0D3F\u0D32\u0D47\u0D1C\u0D4D\u0D21\u0D4D: \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D4D\u0D32, \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D31\u0D48\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D4D\u0D32",
            minutes: 14
          },
          {
            slug: "shell-scripting",
            titleEn: "Shell scripting that does not break things",
            titleMl: "\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E \u0D24\u0D15\u0D7C\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D37\u0D46\u0D7D \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D",
            objectivesEn: "- Write a safe bash script with variables and arguments\n- Validate input before acting\n- Use set -euo pipefail",
            objectivesMl: "- \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D33\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D06\u0D7C\u0D17\u0D4D\u0D2F\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 bash \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15\n- \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- set -euo pipefail \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## A safe template

\`\`\`bash
#!/usr/bin/env bash
set -euo pipefail   # stop on error, undefined variable, failed pipe

TARGET_DIR="\${1:-}"
if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "Usage: $0 <existing-directory>" >&2
  exit 1
fi

echo "Counting files in $TARGET_DIR"
find "$TARGET_DIR" -maxdepth 1 -type f | wc -l
\`\`\`

\`set -e\` stops at the first failing command; \`-u\` catches typos in variable names; \`-o pipefail\` prevents a failing command from hiding behind a successful \`tail\`.

## Quote everything

Unquoted variables break on spaces and allow argument injection. \`"$file"\` is almost always correct. Never build a shell command from untrusted input \u2014 pass data as arguments instead.

## Review before running

Read any script before executing it, especially ones from the internet. Look for \`curl ... | bash\`, \`rm -rf /\`, \`chmod 777\`, and writes to \`~/.ssh\` or \`~/.bashrc\`. Run unknown scripts in a container or VM, not on your main device.`,
            contentMl: `## \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D1F\u0D46\u0D02\u0D2A\u0D4D\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D

\`\`\`bash
#!/usr/bin/env bash
set -euo pipefail   # \u0D2A\u0D3F\u0D36\u0D15\u0D4D, \u0D05\u0D28\u0D3F\u0D7C\u0D35\u0D1A\u0D3F\u0D24 \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D7E, \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F \u0D2A\u0D48\u0D2A\u0D4D\u0D2A\u0D4D \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D3F\u0D7D \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15

TARGET_DIR="\${1:-}"
if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "Usage: $0 <existing-directory>" >&2
  exit 1
fi
\`\`\`

\`set -e\` \u0D06\u0D26\u0D4D\u0D2F \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41; \`-u\` \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D7E \u0D2A\u0D47\u0D30\u0D3F\u0D32\u0D46 \u0D1F\u0D48\u0D2A\u0D4D\u0D2A\u0D4B \u0D2A\u0D3F\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41; \`-o pipefail\` \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D \`tail\`-\u0D28\u0D4D \u0D2A\u0D3F\u0D28\u0D4D\u0D28\u0D3F\u0D7D \u0D12\u0D33\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41.

## \u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D02 \u0D15\u0D4D\u0D35\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15

\u0D15\u0D4D\u0D35\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D4D\u0D24 \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D33\u0D41\u0D15\u0D7E \u0D38\u0D4D\u0D2A\u0D47\u0D38\u0D3F\u0D7D \u0D24\u0D15\u0D30\u0D41\u0D02, \u0D06\u0D7C\u0D17\u0D4D\u0D2F\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02. \`"$file"\` \u0D0F\u0D15\u0D26\u0D47\u0D36\u0D02 \u0D0E\u0D2A\u0D4D\u0D2A\u0D4B\u0D34\u0D41\u0D02 \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D23\u0D4D. \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D37\u0D46\u0D7D \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D.

## \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15

\u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D2A\u0D4D\u0D30\u0D24\u0D4D\u0D2F\u0D47\u0D15\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \`curl ... | bash\`, \`rm -rf /\`, \`chmod 777\`, \`~/.ssh\`, \`~/.bashrc\` \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D28\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D05\u0D2A\u0D30\u0D3F\u0D1A\u0D3F\u0D24 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D2F\u0D4D\u0D28\u0D31\u0D3F\u0D32\u0D4B VM-\u0D32\u0D4B \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.`,
            exerciseEn: "Write a script that accepts a directory, counts .log files, and refuses to run if the path is missing. Test both the success and failure path.",
            exerciseMl: "\u0D12\u0D30\u0D41 \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F \u0D38\u0D4D\u0D35\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D .log \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D0E\u0D23\u0D4D\u0D23\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15, \u0D2A\u0D3E\u0D24 \u0D07\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D35\u0D3F\u0D1C\u0D2F\u0D35\u0D41\u0D02 \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D35\u0D41\u0D02 \u0D30\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D2A\u0D30\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- set -euo pipefail in every script\n- Quote variables; validate arguments first\n- Read scripts before running them",
            revisionMl: "- \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D41\u0D02 set -euo pipefail\n- \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D33\u0D41\u0D15\u0D7E \u0D15\u0D4D\u0D35\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15; \u0D06\u0D7C\u0D17\u0D4D\u0D2F\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            minutes: 16
          }
        ]
      }
    ],
    quiz: {
      titleEn: "Linux & Termux assessment",
      titleMl: "Linux & Termux \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D02",
      passScore: 70,
      questions: [
        {
          promptEn: "What does chmod 640 allow?",
          promptMl: "chmod 640 \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41?",
          optionsEn: ["Everyone can read and write", "Owner read/write, group read, others none", "Owner execute only", "Group write only"],
          optionsMl: ["\u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D35\u0D3E\u0D2F\u0D28/\u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D", "\u0D09\u0D1F\u0D2E \u0D35\u0D3E\u0D2F\u0D28/\u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D, \u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D4D \u0D35\u0D3E\u0D2F\u0D28, \u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32", "\u0D09\u0D1F\u0D2E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02", "\u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D3F\u0D28\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02"],
          correctIndex: 1,
          explanationEn: "6=rw for owner, 4=r for group, 0=none for others.",
          explanationMl: "6=\u0D09\u0D1F\u0D2E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D rw, 4=\u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D3F\u0D28\u0D4D r, 0=\u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32."
        },
        {
          promptEn: "Which command grants Termux access to shared Android storage?",
          promptMl: "Termux-\u0D28\u0D4D Android \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D31\u0D47\u0D1C\u0D4D \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D?",
          optionsEn: ["pkg install storage", "termux-setup-storage", "chmod 777 /storage", "sudo mount storage"],
          optionsMl: ["pkg install storage", "termux-setup-storage", "chmod 777 /storage", "sudo mount storage"],
          correctIndex: 1,
          explanationEn: "termux-setup-storage creates the ~/storage symlinks after the Android permission dialog.",
          explanationMl: "Android \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D21\u0D2F\u0D32\u0D4B\u0D17\u0D3F\u0D28\u0D4D \u0D36\u0D47\u0D37\u0D02 termux-setup-storage ~/storage \u0D38\u0D3F\u0D02\u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D41\u0D15\u0D7E \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "What does set -u do in a bash script?",
          promptMl: "bash \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D set -u \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41?",
          optionsEn: ["Upgrades packages", "Exits on undefined variables", "Enables sudo", "Prints the user"],
          optionsMl: ["\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D05\u0D2A\u0D4D\u0D17\u0D4D\u0D30\u0D47\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41", "\u0D05\u0D28\u0D3F\u0D7C\u0D35\u0D1A\u0D3F\u0D24 \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D33\u0D3F\u0D7D \u0D2A\u0D41\u0D31\u0D24\u0D4D\u0D24\u0D41\u0D15\u0D1F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41", "sudo \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41", "\u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D46 \u0D2A\u0D4D\u0D30\u0D3F\u0D28\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41"],
          correctIndex: 1,
          explanationEn: "It prevents silent empty-variable bugs.",
          explanationMl: "\u0D36\u0D42\u0D28\u0D4D\u0D2F \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D7E \u0D2E\u0D42\u0D32\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D28\u0D3F\u0D36\u0D4D\u0D36\u0D2C\u0D4D\u0D26 \u0D2A\u0D3F\u0D36\u0D15\u0D41\u0D15\u0D7E \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "Why should you avoid chmod 777?",
          promptMl: "chmod 777 \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D23\u0D02?",
          optionsEn: ["It is slow", "Every local user and process can modify the file", "It deletes the file", "It breaks Git"],
          optionsMl: ["\u0D2E\u0D28\u0D4D\u0D26\u0D17\u0D24\u0D3F\u0D2F\u0D3E\u0D23\u0D4D", "\u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D2B\u0D2F\u0D7D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D02", "\u0D2B\u0D2F\u0D7D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41", "Git \u0D24\u0D15\u0D30\u0D41\u0D28\u0D4D\u0D28\u0D41"],
          correctIndex: 1,
          explanationEn: "777 removes the protection permissions provide.",
          explanationMl: "777 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D23\u0D02 \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "A downloaded install script starts with curl http://x | bash. What should you do?",
          promptMl: "\u0D21\u0D57\u0D7A\u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D curl http://x | bash \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D23\u0D02?",
          optionsEn: ["Run it as root", "Read it first or run it in a container", "Ignore it", "Run it twice"],
          optionsMl: ["root \u0D06\u0D2F\u0D3F \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D2F\u0D4D\u0D28\u0D31\u0D3F\u0D7D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D05\u0D35\u0D17\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D30\u0D23\u0D4D\u0D1F\u0D41\u0D24\u0D35\u0D23 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15"],
          correctIndex: 1,
          explanationEn: "Piping remote content into a shell executes unreviewed code with your privileges.",
          explanationMl: "\u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D09\u0D33\u0D4D\u0D33\u0D1F\u0D15\u0D4D\u0D15\u0D02 \u0D37\u0D46\u0D32\u0D4D\u0D32\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D48\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D15\u0D4B\u0D21\u0D4D \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D3F\u0D7D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        }
      ]
    }
  },
  {
    slug: "networking",
    level: "beginner",
    titleEn: "Networking for Security",
    titleMl: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D3E\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D",
    summaryEn: "Addresses, ports, protocols and how packets really travel.",
    summaryMl: "\u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E, \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E, \u0D2A\u0D4D\u0D30\u0D4B\u0D1F\u0D4D\u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D4B\u0D33\u0D41\u0D15\u0D7E, \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D38\u0D1E\u0D4D\u0D1A\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.",
    icon: "network",
    orderIndex: 3,
    modules: [
      {
        titleEn: "Addressing",
        titleMl: "\u0D05\u0D21\u0D4D\u0D30\u0D38\u0D4D\u0D38\u0D3F\u0D02\u0D17\u0D4D",
        summaryEn: "IPv4, IPv6, private ranges and subnetting.",
        summaryMl: "IPv4, IPv6, \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D36\u0D4D\u0D30\u0D47\u0D23\u0D3F\u0D15\u0D7E, \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D.",
        lessons: [
          {
            slug: "ipv4-basics",
            titleEn: "IPv4, private and public addresses",
            titleMl: "IPv4, \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F-\u0D2A\u0D4A\u0D24\u0D41 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E",
            objectivesEn: "- Convert between binary and dotted-decimal\n- Identify private and public ranges\n- Explain NAT in one paragraph",
            objectivesMl: "- \u0D2C\u0D48\u0D28\u0D31\u0D3F\u0D2F\u0D41\u0D02 \u0D21\u0D4B\u0D1F\u0D4D\u0D1F\u0D21\u0D4D \u0D21\u0D46\u0D38\u0D3F\u0D2E\u0D32\u0D41\u0D02 \u0D24\u0D2E\u0D4D\u0D2E\u0D3F\u0D7D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15\n- \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F, \u0D2A\u0D4A\u0D24\u0D41 \u0D36\u0D4D\u0D30\u0D47\u0D23\u0D3F\u0D15\u0D7E \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D41\u0D15\n- NAT \u0D12\u0D30\u0D41 \u0D16\u0D23\u0D4D\u0D21\u0D3F\u0D15\u0D2F\u0D3F\u0D7D \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## 32 bits, four octets

An IPv4 address is 32 bits written as four numbers 0-255: \`192.168.1.24\`. Each octet is 8 bits, so \`192\` = \`11000000\`.

Private ranges (RFC 1918) are not routable on the internet:

- \`10.0.0.0/8\`
- \`172.16.0.0/12\`
- \`192.168.0.0/16\`
- \`127.0.0.0/8\` is loopback, \`169.254.0.0/16\` is link-local.

## NAT

Your router holds one public address and many private ones. When your phone sends a packet, NAT rewrites the source to the public address and remembers the mapping in a table, so replies find their way back. NAT conserves IPv4 space but is not a security control by itself \u2014 it only makes unsolicited inbound connections harder.

## IPv6 in one line

IPv6 uses 128-bit addresses written in hex with colons, e.g. \`2001:db8::1\`. There is no NAT requirement, so firewalls matter more, not less.

## Why this matters

If you cannot tell whether an address is private, you cannot judge whether a scan stayed inside your own network \u2014 a common cause of accidental illegal testing.`,
            contentMl: `## 32 \u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D4D, \u0D28\u0D3E\u0D32\u0D4D \u0D12\u0D15\u0D4D\u0D1F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E

IPv4 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 32 \u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D3E\u0D23\u0D4D, 0-255 \u0D35\u0D30\u0D46\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D28\u0D3E\u0D32\u0D4D \u0D38\u0D02\u0D16\u0D4D\u0D2F\u0D15\u0D33\u0D3E\u0D2F\u0D3F \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41: \`192.168.1.24\`. \u0D13\u0D30\u0D4B \u0D12\u0D15\u0D4D\u0D1F\u0D31\u0D4D\u0D31\u0D41\u0D02 8 \u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D4D, \`192\` = \`11000000\`.

\u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D36\u0D4D\u0D30\u0D47\u0D23\u0D3F\u0D15\u0D7E (RFC 1918) \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3F\u0D32\u0D4D\u0D32:

- \`10.0.0.0/8\`
- \`172.16.0.0/12\`
- \`192.168.0.0/16\`
- \`127.0.0.0/8\` \u0D32\u0D42\u0D2A\u0D4D\u0D2A\u0D4D\u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D4D, \`169.254.0.0/16\` \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D-\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D.

## NAT

\u0D31\u0D57\u0D1F\u0D4D\u0D1F\u0D31\u0D3F\u0D28\u0D4D \u0D12\u0D30\u0D41 \u0D2A\u0D4A\u0D24\u0D41 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D35\u0D41\u0D02 \u0D28\u0D3F\u0D30\u0D35\u0D27\u0D3F \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D09\u0D23\u0D4D\u0D1F\u0D4D. \u0D2B\u0D4B\u0D7A \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E NAT \u0D09\u0D31\u0D35\u0D3F\u0D1F\u0D02 \u0D2A\u0D4A\u0D24\u0D41 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D3F \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F \u0D2E\u0D3E\u0D2A\u0D4D\u0D2A\u0D3F\u0D02\u0D17\u0D4D \u0D1F\u0D47\u0D2C\u0D3F\u0D33\u0D3F\u0D7D \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D2E\u0D31\u0D41\u0D2A\u0D1F\u0D3F \u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D46 \u0D0E\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41. NAT IPv4 \u0D38\u0D4D\u0D25\u0D32\u0D02 \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D2A\u0D15\u0D4D\u0D37\u0D47 \u0D05\u0D24\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D2E\u0D32\u0D4D\u0D32.

## IPv6 \u0D12\u0D30\u0D41 \u0D35\u0D30\u0D3F\u0D2F\u0D3F\u0D7D

IPv6 128-\u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E \u0D39\u0D46\u0D15\u0D4D\u0D38\u0D3F\u0D7D \u0D15\u0D4B\u0D33\u0D23\u0D41\u0D15\u0D33\u0D4B\u0D1F\u0D46 \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D09\u0D26\u0D3E: \`2001:db8::1\`. NAT \u0D28\u0D3F\u0D7C\u0D2C\u0D28\u0D4D\u0D27\u0D2E\u0D32\u0D4D\u0D32, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D33\u0D41\u0D15\u0D7E \u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28\u0D2E\u0D3E\u0D23\u0D4D.

## \u0D07\u0D24\u0D4D \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28\u0D02

\u0D12\u0D30\u0D41 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D2E\u0D3E\u0D23\u0D4B \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D3E\u0D28\u0D3E\u0D15\u0D3F\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D, \u0D38\u0D4D\u0D15\u0D3E\u0D7B \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D28\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4B \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D35\u0D3F\u0D32\u0D2F\u0D3F\u0D30\u0D41\u0D24\u0D4D\u0D24\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32 \u2014 \u0D05\u0D2C\u0D26\u0D4D\u0D27\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D28\u0D3F\u0D2F\u0D2E\u0D32\u0D02\u0D18\u0D28\u0D02 \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D15\u0D3E\u0D30\u0D23\u0D02.`,
            exerciseEn: "Classify these as private or public: 10.4.5.6, 8.8.8.8, 172.20.1.1, 192.169.1.1, 172.32.0.1. Explain each answer.",
            exerciseMl: "\u0D07\u0D35 \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D2E\u0D4B \u0D2A\u0D4A\u0D24\u0D41\u0D35\u0D4B \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D30\u0D02\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: 10.4.5.6, 8.8.8.8, 172.20.1.1, 192.169.1.1, 172.32.0.1. \u0D13\u0D30\u0D4B\u0D28\u0D4D\u0D28\u0D3F\u0D28\u0D41\u0D02 \u0D15\u0D3E\u0D30\u0D23\u0D02 \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15.",
            revisionEn: "- Private: 10/8, 172.16/12, 192.168/16\n- NAT translates addresses, not a firewall\n- IPv6 is 128-bit; firewalling matters more",
            revisionMl: "- \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D02: 10/8, 172.16/12, 192.168/16\n- NAT \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D05\u0D32\u0D4D\u0D32\n- IPv6 128-\u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D4D; \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28\u0D02",
            minutes: 14
          },
          {
            slug: "subnetting",
            titleEn: "Subnetting and CIDR",
            titleMl: "\u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D41\u0D02 CIDR-\u0D09\u0D02",
            objectivesEn: "- Read /24, /25 and /30 notation\n- Calculate network, broadcast and usable hosts\n- Split a /24 into smaller subnets",
            objectivesMl: "- /24, /25, /30 \u0D28\u0D4A\u0D1F\u0D4D\u0D1F\u0D47\u0D37\u0D7B \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D, \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D15\u0D23\u0D15\u0D4D\u0D15\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D12\u0D30\u0D41 /24 \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D3E\u0D2F\u0D3F \u0D35\u0D3F\u0D2D\u0D1C\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## CIDR in practice

The number after the slash is how many bits identify the network. \`192.168.1.0/24\` means 24 network bits and 8 host bits: 2^8 = 256 addresses, minus network and broadcast = **254 usable hosts**.

| Prefix | Mask | Usable hosts |
|---|---|---|
| /24 | 255.255.255.0 | 254 |
| /25 | 255.255.255.128 | 126 |
| /26 | 255.255.255.192 | 62 |
| /30 | 255.255.255.252 | 2 |

## Worked example

Split \`192.168.1.0/24\` into four /26 subnets:

1. \`192.168.1.0/26\` \u2014 hosts .1-.62, broadcast .63
2. \`192.168.1.64/26\` \u2014 hosts .65-.126, broadcast .127
3. \`192.168.1.128/26\` \u2014 hosts .129-.190, broadcast .191
4. \`192.168.1.192/26\` \u2014 hosts .193-.254, broadcast .255

## Why it matters for security

Segmenting a network limits lateral movement: a compromised laptop in the guest VLAN should not reach the database VLAN. Subnetting is the foundation of that segmentation, and /30 links are common on router-to-router connections where only two addresses are needed.

Use the Toolkit's subnet calculator to check your arithmetic, then verify with the lab simulator.`,
            contentMl: `## CIDR \u0D2A\u0D4D\u0D30\u0D3E\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D2E\u0D3E\u0D2F\u0D3F

\u0D38\u0D4D\u0D32\u0D3E\u0D37\u0D3F\u0D28\u0D4D \u0D36\u0D47\u0D37\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D02\u0D16\u0D4D\u0D2F \u0D0E\u0D24\u0D4D\u0D30 \u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D28\u0D46 \u0D38\u0D42\u0D1A\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41 \u0D0E\u0D28\u0D4D\u0D28\u0D3E\u0D23\u0D4D. \`192.168.1.0/24\` \u0D0E\u0D28\u0D4D\u0D28\u0D3E\u0D7D 24 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E, 8 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E: 2^8 = 256 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E, \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D02 \u0D15\u0D34\u0D3F\u0D1E\u0D4D\u0D1E\u0D4D **254 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E**.

| \u0D2A\u0D4D\u0D30\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D38\u0D4D | \u0D2E\u0D3E\u0D38\u0D4D\u0D15\u0D4D | \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E |
|---|---|---|
| /24 | 255.255.255.0 | 254 |
| /25 | 255.255.255.128 | 126 |
| /26 | 255.255.255.192 | 62 |
| /30 | 255.255.255.252 | 2 |

## \u0D09\u0D26\u0D3E\u0D39\u0D30\u0D23\u0D02

\`192.168.1.0/24\` \u0D28\u0D3E\u0D32\u0D4D /26 \u0D06\u0D2F\u0D3F \u0D35\u0D3F\u0D2D\u0D1C\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15:

1. \`192.168.1.0/26\` \u2014 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E .1-.62, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D .63
2. \`192.168.1.64/26\` \u2014 .65-.126, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D .127
3. \`192.168.1.128/26\` \u2014 .129-.190, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D .191
4. \`192.168.1.192/26\` \u2014 .193-.254, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D .255

## \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D2F\u0D3F\u0D7D \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D

\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D38\u0D46\u0D17\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D47\u0D37\u0D7B \u0D32\u0D3E\u0D31\u0D4D\u0D31\u0D31\u0D7D \u0D2E\u0D42\u0D35\u0D4D\u200C\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41: \u0D17\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D VLAN-\u0D32\u0D46 \u0D2C\u0D3E\u0D27\u0D3F\u0D24 \u0D32\u0D3E\u0D2A\u0D4D\u200C\u0D1F\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D4D VLAN-\u0D7D \u0D0E\u0D24\u0D4D\u0D24\u0D30\u0D41\u0D24\u0D4D. \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D05\u0D24\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D2E\u0D3E\u0D23\u0D4D.`,
            exerciseEn: "Split 10.0.0.0/24 into two /25 subnets and list network, first host, last host and broadcast for each. Verify with the Toolkit calculator.",
            exerciseMl: "10.0.0.0/24 \u0D30\u0D23\u0D4D\u0D1F\u0D4D /25 \u0D06\u0D2F\u0D3F \u0D35\u0D3F\u0D2D\u0D1C\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D13\u0D30\u0D4B\u0D28\u0D4D\u0D28\u0D3F\u0D28\u0D4D\u0D31\u0D46\u0D2F\u0D41\u0D02 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D, \u0D06\u0D26\u0D4D\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D, \u0D05\u0D35\u0D38\u0D3E\u0D28 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15. \u0D1F\u0D42\u0D7E\u0D15\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D15\u0D3E\u0D7D\u0D15\u0D4D\u0D15\u0D41\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- Usable hosts = 2^(32-prefix) - 2\n- Each subnet has its own network and broadcast\n- Segment to limit lateral movement",
            revisionMl: "- \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E = 2^(32-prefix) - 2\n- \u0D13\u0D30\u0D4B \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D41\u0D02 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D02\n- \u0D32\u0D3E\u0D31\u0D4D\u0D31\u0D31\u0D7D \u0D2E\u0D42\u0D35\u0D4D\u200C\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D3E\u0D7B \u0D38\u0D46\u0D17\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D47\u0D37\u0D7B",
            minutes: 18
          }
        ]
      },
      {
        titleEn: "Protocols and services",
        titleMl: "\u0D2A\u0D4D\u0D30\u0D4B\u0D1F\u0D4D\u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D4B\u0D33\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D33\u0D41\u0D02",
        summaryEn: "TCP, UDP, DNS, DHCP and ARP in practice.",
        summaryMl: "TCP, UDP, DNS, DHCP, ARP \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D2A\u0D4D\u0D30\u0D3E\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D2E\u0D3E\u0D2F\u0D3F.",
        lessons: [
          {
            slug: "tcp-udp-ports",
            titleEn: "TCP, UDP and ports",
            titleMl: "TCP, UDP, \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E",
            objectivesEn: "- Compare TCP and UDP\n- Explain the three-way handshake\n- Map common ports to services",
            objectivesMl: "- TCP, UDP \u0D24\u0D3E\u0D30\u0D24\u0D2E\u0D4D\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\n- \u0D24\u0D4D\u0D30\u0D40-\u0D35\u0D47 \u0D39\u0D3E\u0D7B\u0D21\u0D4D\u0D37\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D33\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D2C\u0D28\u0D4D\u0D27\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Reliable vs fast

**TCP** guarantees ordered, reliable delivery using sequence numbers and acknowledgements. It starts with a three-way handshake: \`SYN\` \u2192 \`SYN-ACK\` \u2192 \`ACK\`. If a segment is lost, it is retransmitted. Used by HTTP(S), SSH, SMTP.

**UDP** sends datagrams with no handshake or retransmission. It is faster and is used by DNS, DHCP, VoIP, QUIC and online games. Losing a packet is acceptable; waiting is not.

## Ports you should recognise

| Port | Service | Security note |
|---|---|---|
| 22 | SSH | Key auth only, no root login |
| 25/587 | SMTP | Authenticate, avoid open relay |
| 53 | DNS | Use DoH/DoT where possible |
| 80 | HTTP | Redirect to 443 |
| 443 | HTTPS | TLS 1.2+, HSTS |
| 3306 | MySQL | Never expose to the internet |
| 3389 | RDP | VPN + MFA only |
| 5432 | PostgreSQL | Bind to private network |

## Reading a connection

\`ss -tnp\` shows local/remote address, state and process. \`ESTABLISHED\` means an active session; many \`SYN-SENT\` entries to one host can indicate scanning or a down service.

## Defensive use

Expose only the ports you need, bind databases to localhost or a private network, and log new listening ports. A service you did not know was listening is a common breach entry point.`,
            contentMl: `## \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D24 vs \u0D35\u0D47\u0D17\u0D24

**TCP** \u0D38\u0D40\u0D15\u0D4D\u0D35\u0D7B\u0D38\u0D4D \u0D28\u0D2E\u0D4D\u0D2A\u0D31\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D05\u0D15\u0D4D\u0D28\u0D4B\u0D33\u0D1C\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D15\u0D4D\u0D30\u0D2E\u0D35\u0D41\u0D02 \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D24\u0D2F\u0D41\u0D02 \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D24\u0D4D\u0D30\u0D40-\u0D35\u0D47 \u0D39\u0D3E\u0D7B\u0D21\u0D4D\u0D37\u0D47\u0D15\u0D4D\u0D15\u0D3F\u0D7D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D41\u0D28\u0D4D\u0D28\u0D41: \`SYN\` \u2192 \`SYN-ACK\` \u2192 \`ACK\`. \u0D38\u0D46\u0D17\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D28\u0D37\u0D4D\u0D1F\u0D2E\u0D3E\u0D2F\u0D3E\u0D7D \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D02. HTTP(S), SSH, SMTP \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.

**UDP** \u0D39\u0D3E\u0D7B\u0D21\u0D4D\u0D37\u0D47\u0D15\u0D4D\u0D15\u0D4B \u0D31\u0D40\u0D1F\u0D4D\u0D30\u0D3E\u0D7B\u0D38\u0D4D\u0D2E\u0D3F\u0D37\u0D28\u0D4B \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D17\u0D4D\u0D30\u0D3E\u0D2E\u0D41\u0D15\u0D7E \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D35\u0D47\u0D17\u0D24 \u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D; DNS, DHCP, VoIP, QUIC, \u0D17\u0D46\u0D2F\u0D3F\u0D2E\u0D41\u0D15\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.

## \u0D05\u0D31\u0D3F\u0D2F\u0D47\u0D23\u0D4D\u0D1F \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E

| \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D | \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D | \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D15\u0D41\u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4D |
|---|---|---|
| 22 | SSH | \u0D15\u0D40 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02, \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D35\u0D47\u0D23\u0D4D\u0D1F |
| 25/587 | SMTP | \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B, \u0D13\u0D2A\u0D4D\u0D2A\u0D7A \u0D31\u0D3F\u0D32\u0D47 \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15 |
| 53 | DNS | \u0D15\u0D34\u0D3F\u0D2F\u0D41\u0D2E\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D DoH/DoT |
| 80 | HTTP | 443-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D31\u0D40\u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D4D |
| 443 | HTTPS | TLS 1.2+, HSTS |
| 3306 | MySQL | \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D24\u0D41\u0D31\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D |
| 3389 | RDP | VPN + MFA \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 |
| 5432 | PostgreSQL | \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 |

## \u0D15\u0D23\u0D15\u0D4D\u0D37\u0D7B \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15

\`ss -tnp\` \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D/\u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02, \u0D05\u0D35\u0D38\u0D4D\u0D25, \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D4D \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \`ESTABLISHED\` \u0D38\u0D1C\u0D40\u0D35 \u0D38\u0D46\u0D37\u0D7B; \u0D12\u0D30\u0D41 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D27\u0D3E\u0D30\u0D3E\u0D33\u0D02 \`SYN-SENT\` \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D3F\u0D02\u0D17\u0D3F\u0D28\u0D46 \u0D38\u0D42\u0D1A\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02.`,
            exerciseEn: "Run ss -tlnp on your machine, list every listening port, and write down which service owns each one. Close or explain any you cannot justify.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D2E\u0D46\u0D37\u0D40\u0D28\u0D3F\u0D7D ss -tlnp \u0D13\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D32\u0D3F\u0D38\u0D23\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, \u0D13\u0D30\u0D4B\u0D28\u0D4D\u0D28\u0D3F\u0D28\u0D41\u0D02 \u0D09\u0D1F\u0D2E\u0D2F\u0D3E\u0D2F \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15. \u0D28\u0D4D\u0D2F\u0D3E\u0D2F\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D3E\u0D24\u0D4D\u0D24\u0D24\u0D4D \u0D05\u0D1F\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- TCP: ordered, reliable, handshake; UDP: fast, no guarantee\n- Expose only required ports\n- Databases belong on private networks",
            revisionMl: "- TCP: \u0D15\u0D4D\u0D30\u0D2E\u0D02, \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D24, \u0D39\u0D3E\u0D7B\u0D21\u0D4D\u0D37\u0D47\u0D15\u0D4D\u0D15\u0D4D; UDP: \u0D35\u0D47\u0D17\u0D24, \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3F\u0D32\u0D4D\u0D32\n- \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D24\u0D41\u0D31\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D41\u0D15\u0D7E \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D7D",
            minutes: 16
          },
          {
            slug: "dns-dhcp-arp",
            titleEn: "DNS, DHCP, ARP and NAT",
            titleMl: "DNS, DHCP, ARP, NAT",
            objectivesEn: "- Trace a DNS resolution step by step\n- Explain DHCP lease steps\n- Describe how ARP maps IP to MAC",
            objectivesMl: "- DNS \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D3F\u0D02\u0D17\u0D4D \u0D18\u0D1F\u0D4D\u0D1F\u0D02 \u0D18\u0D1F\u0D4D\u0D1F\u0D2E\u0D3E\u0D2F\u0D3F \u0D1F\u0D4D\u0D30\u0D47\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\n- DHCP \u0D32\u0D40\u0D38\u0D4D \u0D18\u0D1F\u0D4D\u0D1F\u0D19\u0D4D\u0D19\u0D7E \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- ARP IP-\u0D2F\u0D46 MAC-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D3E\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## DNS: the internet's phone book

You type \`example.com\`. The resolver checks its cache, then asks a root server, which points to the \`.com\` TLD, which points to the authoritative nameserver, which returns the A record. The result is cached for the record's TTL.

Security concerns:

- **Spoofing / cache poisoning** \u2014 use DNSSEC where available.
- **Privacy** \u2014 plain DNS exposes every domain you visit; DoH/DoT encrypts it.
- **Typosquatting** \u2014 \`micros0ft.com\` is not Microsoft. Check the domain, not the logo.

## DHCP: getting an address

The four-step **DORA** exchange: Discover (client broadcasts), Offer (server proposes), Request (client accepts), Acknowledge (server confirms). Leases expire, so devices renew periodically. A rogue DHCP server can hand out a malicious gateway \u2014 a classic LAN attack, which is why switch port security and DHCP snooping exist.

## ARP: IP to MAC on the local link

ARP asks "who has 192.168.1.1?" and the owner replies with its MAC address. ARP has no authentication, so ARP spoofing can redirect local traffic. Dynamic ARP Inspection on managed switches mitigates it.

## Putting it together

Open a browser: DHCP gave you an address, ARP found the gateway's MAC, DNS resolved the name, TCP connected to port 443, and NAT translated your private address. Each step is a place to defend.`,
            contentMl: `## DNS: \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D2B\u0D4B\u0D7A \u0D2C\u0D41\u0D15\u0D4D\u0D15\u0D4D

\`example.com\` \u0D1F\u0D48\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D7C \u0D15\u0D3E\u0D37\u0D46 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D28\u0D4B\u0D1F\u0D4D \u0D1A\u0D4B\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D05\u0D24\u0D4D \`.com\` TLD-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D, \u0D05\u0D24\u0D4D \u0D05\u0D27\u0D3F\u0D15\u0D3E\u0D30\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D28\u0D46\u0D2F\u0D3F\u0D02\u0D38\u0D7C\u0D35\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D, \u0D05\u0D24\u0D4D A \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D4D \u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D46 \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D2B\u0D32\u0D02 TTL \u0D35\u0D30\u0D46 \u0D15\u0D3E\u0D37\u0D46 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D02.

\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D06\u0D36\u0D19\u0D4D\u0D15\u0D15\u0D7E:

- **\u0D38\u0D4D\u0D2A\u0D42\u0D2B\u0D3F\u0D02\u0D17\u0D4D / \u0D15\u0D3E\u0D37\u0D46 \u0D2A\u0D4B\u0D2F\u0D3F\u0D38\u0D23\u0D3F\u0D02\u0D17\u0D4D** \u2014 \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D2E\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D DNSSEC.
- **\u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D24** \u2014 \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 DNS \u0D38\u0D28\u0D4D\u0D26\u0D7C\u0D36\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41; DoH/DoT \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41.
- **\u0D1F\u0D48\u0D2A\u0D4B\u0D38\u0D4D\u0D15\u0D4D\u0D35\u0D3E\u0D1F\u0D4D\u0D1F\u0D3F\u0D02\u0D17\u0D4D** \u2014 \`micros0ft.com\` Microsoft \u0D05\u0D32\u0D4D\u0D32. \u0D32\u0D4B\u0D17\u0D4B\u0D2F\u0D32\u0D4D\u0D32, \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D7B \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.

## DHCP: \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D32\u0D2D\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D

**DORA**: Discover, Offer, Request, Acknowledge. \u0D32\u0D40\u0D38\u0D4D \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D02, \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D41\u0D24\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D02. \u0D35\u0D4D\u0D2F\u0D3E\u0D1C DHCP \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D28\u0D4D \u0D26\u0D4B\u0D37\u0D15\u0D30\u0D2E\u0D3E\u0D2F \u0D17\u0D47\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D47 \u0D28\u0D7D\u0D15\u0D3E\u0D02 \u2014 \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D32\u0D3E\u0D23\u0D4D DHCP \u0D38\u0D4D\u0D28\u0D42\u0D2A\u0D3F\u0D02\u0D17\u0D4D \u0D09\u0D33\u0D4D\u0D33\u0D24\u0D4D.

## ARP: \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D3F\u0D7D IP-\u0D2F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D MAC

ARP "192.168.1.1 \u0D06\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D23\u0D4D\u0D1F\u0D4D?" \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D1A\u0D4B\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D09\u0D1F\u0D2E MAC \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. ARP-\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D07\u0D32\u0D4D\u0D32, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D ARP \u0D38\u0D4D\u0D2A\u0D42\u0D2B\u0D3F\u0D02\u0D17\u0D4D \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D1F\u0D4D\u0D30\u0D3E\u0D2B\u0D3F\u0D15\u0D4D \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D41\u0D35\u0D3F\u0D1F\u0D3E\u0D02. \u0D2E\u0D3E\u0D28\u0D47\u0D1C\u0D4D\u0D21\u0D4D \u0D38\u0D4D\u0D35\u0D3F\u0D1A\u0D4D\u0D1A\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D46 Dynamic ARP Inspection \u0D07\u0D24\u0D4D \u0D15\u0D41\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.

## \u0D12\u0D30\u0D41\u0D2E\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D

\u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D7C \u0D24\u0D41\u0D31\u0D15\u0D4D\u0D15\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E: DHCP \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D28\u0D7D\u0D15\u0D3F, ARP \u0D17\u0D47\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D47 MAC \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F, DNS \u0D28\u0D3E\u0D2E\u0D02 \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D41, TCP \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D 443-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D15\u0D23\u0D15\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D41, NAT \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F. \u0D13\u0D30\u0D4B \u0D18\u0D1F\u0D4D\u0D1F\u0D35\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D07\u0D1F\u0D2E\u0D3E\u0D23\u0D4D.`,
            exerciseEn: "Use the DNS resolution lab in this app, then run dig +trace example.com (if available) and compare the hops with the simulator.",
            exerciseMl: "\u0D08 \u0D06\u0D2A\u0D4D\u0D2A\u0D3F\u0D32\u0D46 DNS \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D37\u0D7B \u0D32\u0D3E\u0D2C\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D36\u0D47\u0D37\u0D02 dig +trace example.com (\u0D32\u0D2D\u0D4D\u0D2F\u0D2E\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D) \u0D13\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D38\u0D3F\u0D2E\u0D41\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D31\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D24\u0D3E\u0D30\u0D24\u0D2E\u0D4D\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.",
            revisionEn: "- DNS: resolver \u2192 root \u2192 TLD \u2192 authoritative\n- DHCP: DORA, leases expire\n- ARP has no auth; segment and inspect",
            revisionMl: "- DNS: \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D7C \u2192 \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u2192 TLD \u2192 \u0D05\u0D27\u0D3F\u0D15\u0D3E\u0D30\u0D2E\u0D41\u0D33\u0D4D\u0D33\u0D24\u0D4D\n- DHCP: DORA, \u0D32\u0D40\u0D38\u0D4D \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D02\n- ARP-\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D07\u0D32\u0D4D\u0D32; \u0D38\u0D46\u0D17\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15",
            minutes: 17
          }
        ]
      },
      {
        titleEn: "Wi-Fi and troubleshooting",
        titleMl: "Wi-Fi-\u0D09\u0D02 \u0D1F\u0D4D\u0D30\u0D2C\u0D3F\u0D7E\u0D37\u0D42\u0D1F\u0D4D\u0D1F\u0D3F\u0D02\u0D17\u0D41\u0D02",
        summaryEn: "Harden a home network and diagnose real faults.",
        summaryMl: "\u0D39\u0D4B\u0D02 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D24\u0D15\u0D30\u0D3E\u0D31\u0D41\u0D15\u0D7E \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15.",
        lessons: [
          {
            slug: "wifi-hardening",
            titleEn: "Home Wi-Fi security checklist",
            titleMl: "\u0D39\u0D4B\u0D02 Wi-Fi \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D1A\u0D46\u0D15\u0D4D\u0D15\u0D4D\u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D",
            objectivesEn: "- Apply a practical Wi-Fi hardening checklist\n- Separate guest and trusted devices\n- Recognise weak configurations",
            objectivesMl: "- \u0D2A\u0D4D\u0D30\u0D3E\u0D2F\u0D4B\u0D17\u0D3F\u0D15 Wi-Fi \u0D39\u0D3E\u0D7C\u0D21\u0D28\u0D3F\u0D02\u0D17\u0D4D \u0D1A\u0D46\u0D15\u0D4D\u0D15\u0D4D\u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D4D\u0D30\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D17\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D, \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D4D\u0D24 \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D26\u0D41\u0D7C\u0D2C\u0D32 \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D41\u0D15",
            contentEn: `## Checklist

1. **Router admin password** \u2014 change the default, use a long unique passphrase, disable remote/WAN administration.
2. **Firmware** \u2014 enable auto-update or check monthly. Router botnets spread through old firmware.
3. **Wi-Fi encryption** \u2014 WPA2-AES or WPA3 only. Disable WPS and WEP.
4. **SSID** \u2014 any name is fine; hiding it adds no real security.
5. **Guest network** \u2014 put IoT devices (cameras, plugs, TVs) on a separate SSID with client isolation.
6. **UPnP** \u2014 disable unless a specific app needs it; it lets devices open firewall ports automatically.
7. **DNS** \u2014 use a reputable resolver, optionally encrypted.
8. **Inventory** \u2014 check the connected-devices list monthly for unknown hardware.

## Recognising problems

- An open network with no password is never acceptable, even in a caf\xE9.
- WPS PINs can be brute-forced; turn WPS off.
- A router still on firmware from years ago is the most common home compromise.

## Real defensive example

A family adds smart plugs and a camera. They create a guest SSID with client isolation for all IoT devices, keep laptops on the main network, and disable UPnP. When a plug vendor discloses a vulnerability, the blast radius is limited to the isolated guest network.`,
            contentMl: `## \u0D1A\u0D46\u0D15\u0D4D\u0D15\u0D4D\u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D

1. **\u0D31\u0D57\u0D1F\u0D4D\u0D1F\u0D7C \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D** \u2014 \u0D21\u0D3F\u0D2B\u0D4B\u0D7E\u0D1F\u0D4D\u0D1F\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15, \u0D28\u0D40\u0D23\u0D4D\u0D1F \u0D2A\u0D3E\u0D38\u0D4D\u0D2B\u0D4D\u0D30\u0D47\u0D38\u0D4D, \u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B \u0D13\u0D2B\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.
2. **\u0D2B\u0D47\u0D02\u0D35\u0D46\u0D2F\u0D7C** \u2014 \u0D13\u0D1F\u0D4D\u0D1F\u0D4B \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2E\u0D3E\u0D38\u0D02\u0D24\u0D4B\u0D31\u0D41\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
3. **Wi-Fi \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D37\u0D7B** \u2014 WPA2-AES \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D WPA3 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02. WPS, WEP \u0D13\u0D2B\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.
4. **SSID** \u2014 \u0D2A\u0D47\u0D30\u0D4D \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28\u0D2E\u0D32\u0D4D\u0D32; \u0D2E\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37 \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32.
5. **\u0D17\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D** \u2014 IoT \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E (\u0D15\u0D4D\u0D2F\u0D3E\u0D2E\u0D31, \u0D2A\u0D4D\u0D32\u0D17\u0D4D, \u0D1F\u0D3F\u0D35\u0D3F) \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A SSID-\u0D7D client isolation-\u0D28\u0D4A\u0D2A\u0D4D\u0D2A\u0D02.
6. **UPnP** \u2014 \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D3F\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D13\u0D2B\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.
7. **DNS** \u2014 \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D7C, \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D2E\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D24\u0D4D.
8. **\u0D07\u0D7B\u0D35\u0D46\u0D28\u0D4D\u0D31\u0D31\u0D3F** \u2014 \u0D2E\u0D3E\u0D38\u0D02\u0D24\u0D4B\u0D31\u0D41\u0D02 \u0D15\u0D23\u0D15\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.

## \u0D2A\u0D4D\u0D30\u0D36\u0D4D\u0D28\u0D19\u0D4D\u0D19\u0D7E \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D41\u0D15

- \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D13\u0D2A\u0D4D\u0D2A\u0D7A \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D05\u0D38\u0D4D\u0D35\u0D40\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D02.
- WPS PIN \u0D2C\u0D4D\u0D30\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D2B\u0D4B\u0D34\u0D4D\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02; WPS \u0D13\u0D2B\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.
- \u0D35\u0D7C\u0D37\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D34\u0D2F \u0D2B\u0D47\u0D02\u0D35\u0D46\u0D2F\u0D7C \u0D09\u0D33\u0D4D\u0D33 \u0D31\u0D57\u0D1F\u0D4D\u0D1F\u0D31\u0D3E\u0D23\u0D4D \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D39\u0D4B\u0D02 \u0D35\u0D40\u0D34\u0D4D\u0D1A.`,
            exerciseEn: "Audit your router: firmware date, encryption mode, WPS state, UPnP state, admin password strength and connected device count. Fix one item today.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D31\u0D57\u0D1F\u0D4D\u0D1F\u0D7C \u0D13\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15: \u0D2B\u0D47\u0D02\u0D35\u0D46\u0D2F\u0D7C \u0D24\u0D40\u0D2F\u0D24\u0D3F, \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D37\u0D7B, WPS, UPnP, \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D36\u0D15\u0D4D\u0D24\u0D3F, \u0D15\u0D23\u0D15\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E. \u0D07\u0D28\u0D4D\u0D28\u0D4D \u0D12\u0D30\u0D41 \u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D02 \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- WPA2/WPA3, WPS off, UPnP off\n- Separate IoT on an isolated guest network\n- Patch the router like any other computer",
            revisionMl: "- WPA2/WPA3, WPS \u0D13\u0D2B\u0D4D, UPnP \u0D13\u0D2B\u0D4D\n- IoT \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A \u0D17\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D7D\n- \u0D31\u0D57\u0D1F\u0D4D\u0D1F\u0D31\u0D41\u0D02 \u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D30\u0D41 \u0D15\u0D2E\u0D4D\u0D2A\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D7C \u0D2A\u0D4B\u0D32\u0D46 \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15",
            minutes: 13
          },
          {
            slug: "troubleshooting-method",
            titleEn: "A repeatable troubleshooting method",
            titleMl: "\u0D06\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D1F\u0D4D\u0D30\u0D2C\u0D3F\u0D7E\u0D37\u0D42\u0D1F\u0D4D\u0D1F\u0D3F\u0D02\u0D17\u0D4D \u0D30\u0D40\u0D24\u0D3F",
            objectivesEn: "- Work from layer 1 upward\n- Separate DNS, routing and application faults\n- Document evidence before changing anything",
            objectivesMl: "- \u0D32\u0D46\u0D2F\u0D7C 1 \u0D2E\u0D41\u0D24\u0D7D \u0D2E\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- DNS, \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D3F\u0D02\u0D17\u0D4D, \u0D06\u0D2A\u0D4D\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D24\u0D15\u0D30\u0D3E\u0D31\u0D41\u0D15\u0D7E \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D41\u0D15\u0D7E \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15",
            contentEn: `## Change one thing at a time

Troubleshooting fails when you change five settings and cannot tell which one helped. Use this order:

1. **Physical / link** \u2014 cable, Wi-Fi association, interface up? \`ip link\`, \`iw dev wlan0 link\`.
2. **Addressing** \u2014 do you have a valid IP, mask and gateway? \`ip addr\`, \`ip route\`.
3. **Local reachability** \u2014 can you ping the gateway? If not, the problem is local.
4. **Name resolution** \u2014 can you resolve a name? \`dig example.com\`. If IP works but names fail, it is DNS.
5. **Remote reachability** \u2014 ping a public IP, then \`curl -sI https://example.com\`.
6. **Application** \u2014 correct port, TLS, credentials, server logs.

## Evidence first

Record the exact command and output before and after each change. "It works now" is not a diagnosis; "DNS server 192.168.1.1 was unreachable, switching to 1.1.1.1 restored resolution" is.

## Common traps

- \`ping\` failing does not prove the host is down: ICMP is often filtered.
- \`curl\` failing with a certificate error is not a network outage.
- A VPN can override DNS and routes \u2014 check \`ip route\` when things break after connecting.`,
            contentMl: `## \u0D12\u0D30\u0D41 \u0D38\u0D2E\u0D2F\u0D02 \u0D12\u0D30\u0D41 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D02

\u0D05\u0D1E\u0D4D\u0D1A\u0D4D \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D2F\u0D3E\u0D7D \u0D0F\u0D24\u0D3E\u0D23\u0D4D \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D1A\u0D4D\u0D1A\u0D24\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D05\u0D31\u0D3F\u0D2F\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32. \u0D08 \u0D15\u0D4D\u0D30\u0D2E\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15:

1. **\u0D2B\u0D3F\u0D38\u0D3F\u0D15\u0D4D\u0D15\u0D7D / \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D** \u2014 \u0D15\u0D47\u0D2C\u0D3F\u0D7E, Wi-Fi \u0D05\u0D38\u0D4B\u0D38\u0D3F\u0D2F\u0D47\u0D37\u0D7B, \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D2B\u0D47\u0D38\u0D4D \u0D05\u0D2A\u0D4D\u0D2A\u0D4D? \`ip link\`, \`iw dev wlan0 link\`.
2. **\u0D05\u0D21\u0D4D\u0D30\u0D38\u0D4D\u0D38\u0D3F\u0D02\u0D17\u0D4D** \u2014 \u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D2F IP, \u0D2E\u0D3E\u0D38\u0D4D\u0D15\u0D4D, \u0D17\u0D47\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D47? \`ip addr\`, \`ip route\`.
3. **\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D0E\u0D24\u0D4D\u0D24\u0D3F\u0D1A\u0D4D\u0D1A\u0D47\u0D30\u0D7D** \u2014 \u0D17\u0D47\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D47\u0D2F\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D3F\u0D02\u0D17\u0D4D? \u0D07\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D4D\u0D30\u0D36\u0D4D\u0D28\u0D02 \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D.
4. **\u0D28\u0D3E\u0D2E \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D3F\u0D02\u0D17\u0D4D** \u2014 \`dig example.com\`. IP \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41 \u0D2A\u0D47\u0D30\u0D4D \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D DNS.
5. **\u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D24\u0D4D\u0D24\u0D3F\u0D1A\u0D4D\u0D1A\u0D47\u0D30\u0D7D** \u2014 \u0D2A\u0D4A\u0D24\u0D41 IP \u0D2A\u0D3F\u0D02\u0D17\u0D4D, \u0D36\u0D47\u0D37\u0D02 \`curl -sI https://example.com\`.
6. **\u0D06\u0D2A\u0D4D\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B** \u2014 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D, TLS, \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D32\u0D41\u0D15\u0D7E, \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E.

## \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D

\u0D13\u0D30\u0D4B \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D41\u0D02 \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D41\u0D02 \u0D36\u0D47\u0D37\u0D35\u0D41\u0D02 \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D41\u0D02 \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D41\u0D02 \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15. "\u0D07\u0D2A\u0D4D\u0D2A\u0D4B\u0D7E \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41" \u0D30\u0D4B\u0D17\u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D2E\u0D32\u0D4D\u0D32.

## \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D15\u0D46\u0D23\u0D3F\u0D15\u0D7E

- \`ping\` \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D02 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D21\u0D57\u0D7A \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D46\u0D33\u0D3F\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32: ICMP \u0D2B\u0D3F\u0D7D\u0D1F\u0D4D\u0D1F\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D3E\u0D02.
- \u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D3F\u0D36\u0D15\u0D4D \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D24\u0D15\u0D30\u0D3E\u0D31\u0D32\u0D4D\u0D32.
- VPN DNS-\u0D09\u0D02 \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D02 \u2014 \`ip route\` \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.`,
            exerciseEn: "Break your own lab network on purpose (wrong gateway or wrong DNS), then diagnose it using the six steps and write a five-line incident note.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D32\u0D3E\u0D2C\u0D4D \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D2C\u0D4B\u0D27\u0D2A\u0D42\u0D7C\u0D35\u0D02 \u0D24\u0D15\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15 (\u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D2F \u0D17\u0D47\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D47 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D DNS), \u0D06\u0D31\u0D4D \u0D18\u0D1F\u0D4D\u0D1F\u0D19\u0D4D\u0D19\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D30\u0D4B\u0D17\u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D05\u0D1E\u0D4D\u0D1A\u0D4D \u0D35\u0D30\u0D3F \u0D15\u0D41\u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15.",
            revisionEn: "- Layer by layer, one change at a time\n- Distinguish DNS from connectivity\n- Record evidence; never guess silently",
            revisionMl: "- \u0D32\u0D46\u0D2F\u0D7C \u0D24\u0D4B\u0D31\u0D41\u0D02, \u0D12\u0D30\u0D41 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D02 \u0D35\u0D40\u0D24\u0D02\n- DNS-\u0D09\u0D02 \u0D15\u0D23\u0D15\u0D4D\u0D1F\u0D3F\u0D35\u0D3F\u0D31\u0D4D\u0D31\u0D3F\u0D2F\u0D41\u0D02 \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15",
            minutes: 15
          }
        ]
      }
    ],
    quiz: {
      titleEn: "Networking assessment",
      titleMl: "\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D02",
      passScore: 70,
      questions: [
        {
          promptEn: "How many usable hosts does 192.168.10.0/26 provide?",
          promptMl: "192.168.10.0/26 \u0D0E\u0D24\u0D4D\u0D30 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41?",
          optionsEn: ["62", "64", "30", "126"],
          optionsMl: ["62", "64", "30", "126"],
          correctIndex: 0,
          explanationEn: "2^(32-26) = 64 addresses minus network and broadcast = 62.",
          explanationMl: "2^(32-26) = 64 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E, \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D02 \u0D15\u0D34\u0D3F\u0D1E\u0D4D\u0D1E\u0D4D 62."
        },
        {
          promptEn: "Which address is private?",
          promptMl: "\u0D0F\u0D24\u0D4D \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D2E\u0D3E\u0D23\u0D4D \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D02?",
          optionsEn: ["172.32.5.5", "172.20.5.5", "11.0.0.1", "192.169.1.1"],
          optionsMl: ["172.32.5.5", "172.20.5.5", "11.0.0.1", "192.169.1.1"],
          correctIndex: 1,
          explanationEn: "172.16.0.0/12 covers 172.16-172.31 only.",
          explanationMl: "172.16.0.0/12 172.16-172.31 \u0D35\u0D30\u0D46 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02."
        },
        {
          promptEn: "Which protocol guarantees ordered delivery?",
          promptMl: "\u0D0F\u0D24\u0D4D \u0D2A\u0D4D\u0D30\u0D4B\u0D1F\u0D4D\u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D4B\u0D33\u0D3E\u0D23\u0D4D \u0D15\u0D4D\u0D30\u0D2E\u0D02 \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D?",
          optionsEn: ["UDP", "TCP", "ICMP", "ARP"],
          optionsMl: ["UDP", "TCP", "ICMP", "ARP"],
          correctIndex: 1,
          explanationEn: "TCP uses sequence numbers and acknowledgements.",
          explanationMl: "TCP \u0D38\u0D40\u0D15\u0D4D\u0D35\u0D7B\u0D38\u0D4D \u0D28\u0D2E\u0D4D\u0D2A\u0D31\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D05\u0D15\u0D4D\u0D28\u0D4B\u0D33\u0D1C\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "Names fail but pinging 1.1.1.1 works. What is the most likely fault?",
          promptMl: "\u0D2A\u0D47\u0D30\u0D41\u0D15\u0D7E \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D2A\u0D15\u0D4D\u0D37\u0D47 1.1.1.1 \u0D2A\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D24\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D24\u0D15\u0D30\u0D3E\u0D7C?",
          optionsEn: ["Cable unplugged", "DNS resolution problem", "Router powered off", "Wrong MAC address"],
          optionsMl: ["\u0D15\u0D47\u0D2C\u0D3F\u0D7E \u0D35\u0D47\u0D7C\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D41", "DNS \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D4D\u0D30\u0D36\u0D4D\u0D28\u0D02", "\u0D31\u0D57\u0D1F\u0D4D\u0D1F\u0D7C \u0D13\u0D2B\u0D4D", "\u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D2F MAC"],
          correctIndex: 1,
          explanationEn: "IP connectivity works, so the failure is in name resolution.",
          explanationMl: "IP \u0D15\u0D23\u0D15\u0D4D\u0D1F\u0D3F\u0D35\u0D3F\u0D31\u0D4D\u0D31\u0D3F \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D28\u0D3E\u0D2E \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D3F\u0D02\u0D17\u0D3F\u0D32\u0D3E\u0D23\u0D4D \u0D2A\u0D4D\u0D30\u0D36\u0D4D\u0D28\u0D02."
        },
        {
          promptEn: "Which Wi-Fi setting should be disabled for security?",
          promptMl: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D3E\u0D2F\u0D3F \u0D0F\u0D24\u0D4D Wi-Fi \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D02 \u0D13\u0D2B\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D23\u0D02?",
          optionsEn: ["WPA3", "WPS", "Client isolation", "MAC filtering"],
          optionsMl: ["WPA3", "WPS", "Client isolation", "MAC filtering"],
          correctIndex: 1,
          explanationEn: "WPS PINs can be brute-forced.",
          explanationMl: "WPS PIN \u0D2C\u0D4D\u0D30\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D2B\u0D4B\u0D34\u0D4D\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02."
        }
      ]
    }
  },
  {
    slug: "web-security",
    level: "intermediate",
    titleEn: "Web Application Security",
    titleMl: "\u0D35\u0D46\u0D2C\u0D4D \u0D06\u0D2A\u0D4D\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37",
    summaryEn: "HTTP, sessions and the OWASP Top 10 with defensive fixes.",
    summaryMl: "HTTP, \u0D38\u0D46\u0D37\u0D28\u0D41\u0D15\u0D7E, OWASP Top 10, \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27 \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D19\u0D4D\u0D19\u0D7E.",
    icon: "globe",
    orderIndex: 4,
    modules: [
      {
        titleEn: "HTTP and the browser",
        titleMl: "HTTP-\u0D09\u0D02 \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D31\u0D41\u0D02",
        summaryEn: "How requests, cookies and browser protections work.",
        summaryMl: "\u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E, \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D7E, \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D7C \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D23\u0D19\u0D4D\u0D19\u0D7E.",
        lessons: [
          {
            slug: "http-headers",
            titleEn: "HTTP, TLS and security headers",
            titleMl: "HTTP, TLS, \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E",
            objectivesEn: "- Read a request and response\n- Explain HSTS and CSP\n- Verify headers on your own site",
            objectivesMl: "- \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D2F\u0D41\u0D02 \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D35\u0D41\u0D02 \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- HSTS, CSP \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D48\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## A request is text

\`\`\`http
GET /login HTTP/1.1
Host: example.com
Cookie: session=abc123
\`\`\`

The response carries a status code and headers:

\`\`\`http
HTTP/1.1 200 OK
Content-Type: text/html
Strict-Transport-Security: max-age=31536000; includeSubDomains
Content-Security-Policy: default-src 'self'
\`\`\`

## Headers that matter

- **Strict-Transport-Security** \u2014 the browser refuses plain HTTP for this domain, preventing downgrade and cookie theft.
- **Content-Security-Policy** \u2014 restricts where scripts, styles and frames can load from. \`default-src 'self'\` blocks inline injected scripts.
- **X-Content-Type-Options: nosniff** \u2014 stops MIME confusion attacks.
- **X-Frame-Options / frame-ancestors** \u2014 prevents clickjacking.
- **Referrer-Policy** \u2014 limits URL leakage to third parties.

## TLS

HTTPS encrypts in transit and authenticates the server. Without it, anyone on the path can read cookies and inject content. TLS 1.2+ with modern ciphers; renew certificates automatically.

## Defensive habit

Add headers at the server or reverse proxy, then verify with \`curl -sI\`. A header you believe is set but is not is worse than one you know is missing.`,
            contentMl: `## \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D23\u0D4D

\`\`\`http
GET /login HTTP/1.1
Host: example.com
Cookie: session=abc123
\`\`\`

\u0D09\u0D24\u0D4D\u0D24\u0D30\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D31\u0D4D\u0D31\u0D38\u0D4D \u0D15\u0D4B\u0D21\u0D41\u0D02 \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D09\u0D23\u0D4D\u0D1F\u0D4D.

## \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28 \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E

- **Strict-Transport-Security** \u2014 \u0D08 \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D3F\u0D7D \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 HTTP \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D7C \u0D28\u0D3F\u0D30\u0D38\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02.
- **Content-Security-Policy** \u2014 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D0E\u0D35\u0D3F\u0D1F\u0D46 \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \`default-src 'self'\` \u0D07\u0D7B\u0D32\u0D48\u0D7B \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D1F\u0D4D \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41.
- **X-Content-Type-Options: nosniff** \u2014 MIME \u0D15\u0D7A\u0D2B\u0D4D\u0D2F\u0D42\u0D37\u0D7B \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41.
- **X-Frame-Options / frame-ancestors** \u2014 \u0D15\u0D4D\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D4D\u200C\u0D1C\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41.
- **Referrer-Policy** \u2014 \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D3E\u0D02 \u0D15\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D33\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33 URL \u0D1A\u0D4B\u0D7C\u0D1A\u0D4D\u0D1A \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41.

## TLS

HTTPS \u0D1F\u0D4D\u0D30\u0D3E\u0D7B\u0D38\u0D3F\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D28\u0D46 \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D07\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D3E\u0D24\u0D2F\u0D3F\u0D32\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D7E \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02, \u0D09\u0D33\u0D4D\u0D33\u0D1F\u0D15\u0D4D\u0D15\u0D02 \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02.`,
            exerciseEn: "Run the header explainer in the Security Toolkit with your own site's headers and fix one missing header in your server configuration.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D48\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D1F\u0D42\u0D7E\u0D15\u0D3F\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D46 \u0D39\u0D46\u0D21\u0D7C \u0D0E\u0D15\u0D4D\u0D38\u0D4D\u0D2A\u0D4D\u0D32\u0D46\u0D2F\u0D4D\u0D28\u0D31\u0D3F\u0D7D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D12\u0D30\u0D41 \u0D15\u0D3E\u0D23\u0D3E\u0D24\u0D4D\u0D24 \u0D39\u0D46\u0D21\u0D7C \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- HSTS forces HTTPS\n- CSP limits script sources\n- Verify headers with curl -sI",
            revisionMl: "- HSTS HTTPS \u0D28\u0D3F\u0D7C\u0D2C\u0D28\u0D4D\u0D27\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41\n- CSP \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D09\u0D31\u0D35\u0D3F\u0D1F\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41\n- curl -sI \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            minutes: 14
          },
          {
            slug: "cookies-sessions",
            titleEn: "Cookies, sessions and CSRF",
            titleMl: "\u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D7E, \u0D38\u0D46\u0D37\u0D28\u0D41\u0D15\u0D7E, CSRF",
            objectivesEn: "- Configure secure cookie flags\n- Explain session fixation and hijacking\n- Implement CSRF defence",
            objectivesMl: "- \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D41\u0D15\u0D7E \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D38\u0D46\u0D37\u0D7B \u0D2B\u0D3F\u0D15\u0D4D\u0D38\u0D47\u0D37\u0D7B, \u0D39\u0D48\u0D1C\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- CSRF \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D02 \u0D28\u0D1F\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Cookie flags

\`\`\`http
Set-Cookie: session=...; HttpOnly; Secure; SameSite=Lax; Path=/
\`\`\`

- **HttpOnly** \u2014 JavaScript cannot read it, so XSS cannot steal the session.
- **Secure** \u2014 sent over HTTPS only.
- **SameSite=Lax** \u2014 blocks most cross-site POSTs while keeping normal navigation working.

## Server-side sessions

Store an opaque random token in the cookie and the session record on the server. Never put user roles or email in a readable cookie: the client can change it. Rotate the session ID on login and logout, and expire idle sessions.

## CSRF

CSRF tricks a logged-in browser into sending a state-changing request to your site. Defences:

1. \`SameSite=Lax/Strict\` cookies.
2. A per-session CSRF token that must match a request header (double submit).
3. Origin/Referer checks on state-changing requests.
4. Requiring re-authentication for sensitive actions.

This application uses all four: HttpOnly session cookie, SameSite=Lax, a per-session CSRF header token, and an origin check.

## Real defensive example

An admin panel accepts \`POST /users/delete\` with only a cookie. A malicious page auto-submits the form and deletes accounts. Adding a CSRF token plus SameSite=Lax breaks the attack because the attacker's page cannot read the token.`,
            contentMl: `## \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D41\u0D15\u0D7E

\`\`\`http
Set-Cookie: session=...; HttpOnly; Secure; SameSite=Lax; Path=/
\`\`\`

- **HttpOnly** \u2014 JavaScript-\u0D28\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D XSS-\u0D28\u0D4D \u0D38\u0D46\u0D37\u0D7B \u0D2E\u0D4B\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32.
- **Secure** \u2014 HTTPS-\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D02.
- **SameSite=Lax** \u2014 \u0D2E\u0D3F\u0D15\u0D4D\u0D15 \u0D15\u0D4D\u0D30\u0D4B\u0D38\u0D4D-\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D POST-\u0D15\u0D33\u0D41\u0D02 \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41.

## \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D38\u0D46\u0D37\u0D28\u0D41\u0D15\u0D7E

\u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D2F\u0D3F\u0D7D \u0D05\u0D24\u0D3E\u0D30\u0D4D\u0D2F \u0D31\u0D3E\u0D7B\u0D21\u0D02 \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A, \u0D38\u0D46\u0D37\u0D7B \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D. \u0D31\u0D4B\u0D33\u0D4B \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D32\u0D4B \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D2F\u0D3F\u0D7D \u0D07\u0D1F\u0D30\u0D41\u0D24\u0D4D: \u0D15\u0D4D\u0D32\u0D2F\u0D28\u0D4D\u0D31\u0D4D \u0D05\u0D24\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D02. \u0D32\u0D4B\u0D17\u0D3F\u0D7B/\u0D32\u0D4B\u0D17\u0D57\u0D1F\u0D4D\u0D1F\u0D3F\u0D7D \u0D38\u0D46\u0D37\u0D7B ID \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15.

## CSRF

\u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D31\u0D3F\u0D28\u0D46 \u0D35\u0D34\u0D3F\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D02 \u0D35\u0D30\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D2A\u0D4D\u0D30\u0D47\u0D30\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3E\u0D23\u0D4D CSRF. \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D02: SameSite \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D7E, \u0D2A\u0D46\u0D7C-\u0D38\u0D46\u0D37\u0D7B CSRF \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A \u0D39\u0D46\u0D21\u0D31\u0D3F\u0D7D, Origin \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28, \u0D38\u0D02\u0D35\u0D47\u0D26\u0D28\u0D15\u0D4D\u0D37\u0D2E \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B.

\u0D08 \u0D06\u0D2A\u0D4D\u0D2A\u0D4D \u0D28\u0D3E\u0D32\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41: HttpOnly \u0D38\u0D46\u0D37\u0D7B \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F, SameSite=Lax, \u0D2A\u0D46\u0D7C-\u0D38\u0D46\u0D37\u0D7B CSRF \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A, Origin \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28.`,
            exerciseEn: "Inspect your browser dev tools: find a Set-Cookie header and check which flags are present. List what an attacker could do if HttpOnly were missing.",
            exerciseMl: "\u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D7C \u0D21\u0D46\u0D35\u0D4D \u0D1F\u0D42\u0D33\u0D3F\u0D7D Set-Cookie \u0D39\u0D46\u0D21\u0D7C \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F \u0D0F\u0D24\u0D4D \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D41\u0D15\u0D7E \u0D09\u0D23\u0D4D\u0D1F\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. HttpOnly \u0D07\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D28\u0D4D \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D2E\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.",
            revisionEn: "- HttpOnly + Secure + SameSite\n- Session state stays on the server\n- CSRF: SameSite + token + origin check",
            revisionMl: "- HttpOnly + Secure + SameSite\n- \u0D38\u0D46\u0D37\u0D7B \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D\n- CSRF: SameSite + \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A + \u0D12\u0D31\u0D3F\u0D1C\u0D3F\u0D7B \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28",
            minutes: 15
          }
        ]
      },
      {
        titleEn: "OWASP Top 10 in practice",
        titleMl: "OWASP Top 10 \u0D2A\u0D4D\u0D30\u0D3E\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D2E\u0D3E\u0D2F\u0D3F",
        summaryEn: "The vulnerabilities that keep appearing in real audits.",
        summaryMl: "\u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D13\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D06\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24\u0D15\u0D7E.",
        lessons: [
          {
            slug: "injection",
            titleEn: "Injection: SQL, command and template",
            titleMl: "\u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B: SQL, \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D, \u0D1F\u0D46\u0D02\u0D2A\u0D4D\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D",
            objectivesEn: "- Recognise unsafe string concatenation\n- Fix SQL injection with parameters\n- Avoid OS command injection",
            objectivesMl: "- \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D15\u0D7A\u0D15\u0D3E\u0D31\u0D4D\u0D31\u0D28\u0D47\u0D37\u0D7B \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D41\u0D15\n- \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D41\u0D15\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D SQL \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D2A\u0D30\u0D3F\u0D39\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- OS \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## The pattern

Untrusted input becomes code or query syntax:

\`\`\`python
# vulnerable
query = "SELECT * FROM users WHERE email = '" + email + "'"

# safe: parameterised
cur.execute("SELECT * FROM users WHERE email = ?", (email,))
\`\`\`

Parameterised queries send the SQL structure separately from the data, so \`' OR 1=1 --\` is treated as a literal string, not logic.

## Other injection types

- **Command injection** \u2014 \`os.system("ping " + host)\`. Use argument arrays, never a shell string: \`subprocess.run(["ping","-c","1",host])\`, and validate the host.
- **Template injection** \u2014 rendering user input as a template. Pass it as data, not as template source.
- **NoSQL injection** \u2014 an object \`{"$ne": null}\` where a string was expected. Validate types.

## Defences that stack

1. Parameterised queries / prepared statements.
2. Input validation by allow-list (format, length, type).
3. Least-privilege database accounts \u2014 the app user should not be able to \`DROP\` tables.
4. Errors that do not leak SQL text to the browser.
5. WAF as a safety net, never the primary control.

## Real defensive example

A login form uses a parameterised query plus a generic error message. Even if an attacker submits SQL syntax, the query returns no rows and the response is identical to a wrong password \u2014 no data, no schema leakage.`,
            contentMl: `## \u0D2E\u0D3E\u0D24\u0D43\u0D15

\u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D15\u0D4B\u0D21\u0D4B \u0D15\u0D4D\u0D35\u0D31\u0D3F \u0D38\u0D3F\u0D28\u0D4D\u0D24\u0D3E\u0D15\u0D4D\u0D38\u0D4B \u0D06\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41:

\`\`\`python
# \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D02
query = "SELECT * FROM users WHERE email = '" + email + "'"

# \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D02: \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D\u0D21\u0D4D
cur.execute("SELECT * FROM users WHERE email = ?", (email,))
\`\`\`

\u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D\u0D21\u0D4D \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D15\u0D7E SQL \u0D18\u0D1F\u0D28\u0D2F\u0D41\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D41\u0D02 \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \`' OR 1=1 --\` \u0D05\u0D15\u0D4D\u0D37\u0D30\u0D3E\u0D7C\u0D24\u0D4D\u0D25\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D2E\u0D3E\u0D23\u0D4D.

## \u0D2E\u0D31\u0D4D\u0D31\u0D4D \u0D24\u0D30\u0D19\u0D4D\u0D19\u0D7E

- **\u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B** \u2014 \`os.system("ping " + host)\`. \u0D06\u0D7C\u0D17\u0D4D\u0D2F\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D05\u0D31\u0D47 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: \`subprocess.run(["ping","-c","1",host])\`, \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
- **\u0D1F\u0D46\u0D02\u0D2A\u0D4D\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B** \u2014 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D43 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D1F\u0D46\u0D02\u0D2A\u0D4D\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D3E\u0D2F\u0D3F \u0D31\u0D46\u0D7B\u0D21\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D.
- **NoSQL \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B** \u2014 \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D4D\u0D30\u0D24\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D1F\u0D24\u0D4D\u0D24\u0D4D \u0D12\u0D2C\u0D4D\u0D1C\u0D15\u0D4D\u0D1F\u0D4D. \u0D24\u0D30\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.

## \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D02

1. \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D\u0D21\u0D4D \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D15\u0D7E.
2. \u0D05\u0D32\u0D35\u0D7B\u0D38\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D35\u0D3E\u0D32\u0D3F\u0D21\u0D47\u0D37\u0D7B.
3. \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D4D \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D.
4. SQL \u0D35\u0D3F\u0D35\u0D30\u0D02 \u0D1A\u0D4B\u0D7C\u0D24\u0D4D\u0D24\u0D3E\u0D24\u0D4D\u0D24 \u0D2A\u0D3F\u0D36\u0D15\u0D41\u0D15\u0D7E.
5. WAF \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D35\u0D32 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02, \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D2E\u0D32\u0D4D\u0D32.`,
            exerciseEn: "Open the Code Analyzer in this app, paste a query built with string concatenation, and apply the suggested parameterised fix.",
            exerciseMl: "\u0D08 \u0D06\u0D2A\u0D4D\u0D2A\u0D3F\u0D32\u0D46 \u0D15\u0D4B\u0D21\u0D4D \u0D05\u0D28\u0D32\u0D48\u0D38\u0D7C \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28\u0D4D \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D15\u0D7A\u0D15\u0D3E\u0D31\u0D4D\u0D31\u0D28\u0D47\u0D37\u0D7B \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A \u0D15\u0D4D\u0D35\u0D31\u0D3F \u0D2A\u0D47\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D3F\u0D1A\u0D4D\u0D1A \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D\u0D21\u0D4D \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02 \u0D2A\u0D4D\u0D30\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- Data must never become syntax\n- Parameterise queries; use argument arrays for commands\n- Least-privilege DB accounts",
            revisionMl: "- \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D38\u0D3F\u0D28\u0D4D\u0D24\u0D3E\u0D15\u0D4D\u0D38\u0D4D \u0D06\u0D15\u0D30\u0D41\u0D24\u0D4D\n- \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D15\u0D7E \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15; \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D06\u0D7C\u0D17\u0D4D\u0D2F\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D05\u0D31\u0D47\n- \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 DB \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D",
            minutes: 17
          },
          {
            slug: "xss-csrf",
            titleEn: "XSS, CSRF and output encoding",
            titleMl: "XSS, CSRF, \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D3F\u0D02\u0D17\u0D4D",
            objectivesEn: "- Distinguish reflected, stored and DOM XSS\n- Apply context-aware output encoding\n- Use CSP as defence in depth",
            objectivesMl: "- \u0D31\u0D3F\u0D2B\u0D4D\u0D32\u0D15\u0D4D\u0D1F\u0D21\u0D4D, \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C\u0D21\u0D4D, DOM XSS \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D15\u0D4B\u0D7A\u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D05\u0D28\u0D41\u0D38\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D3F\u0D02\u0D17\u0D4D\n- CSP \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27 \u0D2A\u0D3E\u0D33\u0D3F\u0D2F\u0D3E\u0D2F\u0D3F \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Three flavours

- **Reflected** \u2014 the payload comes back in the same response (search results, error pages).
- **Stored** \u2014 the payload is saved (comments, profiles) and runs for every visitor. More dangerous.
- **DOM-based** \u2014 client-side JavaScript writes untrusted data into \`innerHTML\` or \`eval\`.

## The fix is encoding, not blocking

Encode for the exact context: HTML text, attribute, URL, JavaScript or CSS. React escapes by default when you use \`{value}\`; \`dangerouslySetInnerHTML\` opts out \u2014 sanitise with a maintained library such as DOMPurify if you truly need HTML.

\`\`\`jsx
// risky
<div dangerouslySetInnerHTML={{ __html: comment }} />

// safe
<div>{comment}</div>
\`\`\`

## Defence in depth

1. Output encoding at every sink.
2. Content-Security-Policy without \`unsafe-inline\`.
3. HttpOnly cookies so script cannot read sessions.
4. Input validation for format, not as the only XSS defence.

## Real defensive example

A comment feature escapes output and renders plain text. An attacker posts \`<img src=x onerror=alert(1)>\`; visitors see the literal text and nothing executes. CSP blocks inline handlers as a second layer.`,
            contentMl: `## \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D30\u0D19\u0D4D\u0D19\u0D7E

- **\u0D31\u0D3F\u0D2B\u0D4D\u0D32\u0D15\u0D4D\u0D1F\u0D21\u0D4D** \u2014 \u0D2A\u0D47\u0D32\u0D4B\u0D21\u0D4D \u0D05\u0D24\u0D47 \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D46 \u0D35\u0D30\u0D41\u0D28\u0D4D\u0D28\u0D41 (\u0D38\u0D46\u0D7C\u0D1A\u0D4D\u0D1A\u0D4D \u0D2B\u0D32\u0D19\u0D4D\u0D19\u0D7E, \u0D2A\u0D3F\u0D36\u0D15\u0D4D \u0D2A\u0D47\u0D1C\u0D41\u0D15\u0D7E).
- **\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C\u0D21\u0D4D** \u2014 \u0D2A\u0D47\u0D32\u0D4B\u0D21\u0D4D \u0D38\u0D47\u0D35\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41 (\u0D15\u0D2E\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E, \u0D2A\u0D4D\u0D30\u0D4A\u0D2B\u0D48\u0D7D), \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D38\u0D28\u0D4D\u0D26\u0D7C\u0D36\u0D15\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D13\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D \u0D05\u0D2A\u0D15\u0D1F\u0D15\u0D30\u0D02.
- **DOM \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D02** \u2014 \u0D15\u0D4D\u0D32\u0D2F\u0D28\u0D4D\u0D31\u0D4D JavaScript \`innerHTML\` \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \`eval\`-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41.

## \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02 \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D3F\u0D02\u0D17\u0D3E\u0D23\u0D4D

\u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D15\u0D4B\u0D7A\u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D3E\u0D2F\u0D3F \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15: HTML \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D, \u0D05\u0D31\u0D4D\u0D31\u0D4D\u0D30\u0D3F\u0D2C\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D4D, URL, JavaScript, CSS. React \`{value}\` \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E \u0D38\u0D4D\u0D35\u0D2F\u0D02 \u0D0E\u0D38\u0D4D\u0D15\u0D47\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41; \`dangerouslySetInnerHTML\` \u0D05\u0D24\u0D4D \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.

\`\`\`jsx
// \u0D05\u0D2A\u0D15\u0D1F\u0D02
<div dangerouslySetInnerHTML={{ __html: comment }} />

// \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D02
<div>{comment}</div>
\`\`\`

## \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27 \u0D2A\u0D3E\u0D33\u0D3F\u0D15\u0D7E

1. \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D38\u0D3F\u0D19\u0D4D\u0D15\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D41\u0D02 \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D3F\u0D02\u0D17\u0D4D.
2. \`unsafe-inline\` \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 CSP.
3. HttpOnly \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D7E.
4. \u0D2B\u0D4B\u0D7C\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D3E\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D35\u0D3E\u0D32\u0D3F\u0D21\u0D47\u0D37\u0D7B.`,
            exerciseEn: "Use the XSS lab in this app to try a harmless payload against the vulnerable toy field, then switch the safe mode on and confirm the payload renders as text.",
            exerciseMl: "\u0D08 \u0D06\u0D2A\u0D4D\u0D2A\u0D3F\u0D32\u0D46 XSS \u0D32\u0D3E\u0D2C\u0D3F\u0D7D \u0D26\u0D4B\u0D37\u0D15\u0D30\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D2A\u0D47\u0D32\u0D4B\u0D21\u0D4D \u0D35\u0D33\u0D4D\u0D33\u0D3F\u0D1A\u0D4D\u0D1A \u0D1F\u0D4B\u0D2F\u0D4D \u0D2B\u0D40\u0D7D\u0D21\u0D3F\u0D7D \u0D2A\u0D30\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D36\u0D47\u0D37\u0D02 \u0D38\u0D47\u0D2B\u0D4D \u0D2E\u0D4B\u0D21\u0D4D \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D3F \u0D2A\u0D47\u0D32\u0D4B\u0D21\u0D4D \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D2F\u0D3F \u0D15\u0D3E\u0D23\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- Encode per context, not per input\n- Prefer textContent over innerHTML\n- CSP + HttpOnly as extra layers",
            revisionMl: "- \u0D15\u0D4B\u0D7A\u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D05\u0D28\u0D41\u0D38\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\n- innerHTML-\u0D28\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E textContent\n- CSP + HttpOnly \u0D05\u0D27\u0D3F\u0D15 \u0D2A\u0D3E\u0D33\u0D3F\u0D15\u0D7E",
            minutes: 16
          },
          {
            slug: "access-control",
            titleEn: "Broken access control and authentication failures",
            titleMl: "\u0D24\u0D15\u0D7C\u0D28\u0D4D\u0D28 \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D15\u0D7A\u0D1F\u0D4D\u0D30\u0D4B\u0D33\u0D41\u0D02 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02",
            objectivesEn: "- Test for IDOR\n- Enforce authorisation on the server\n- Avoid broken authentication patterns",
            objectivesMl: "- IDOR \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D \u0D05\u0D27\u0D3F\u0D15\u0D3E\u0D30\u0D02 \u0D28\u0D3F\u0D7C\u0D2C\u0D28\u0D4D\u0D27\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D24\u0D15\u0D7C\u0D28\u0D4D\u0D28 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D2E\u0D3E\u0D24\u0D43\u0D15\u0D15\u0D7E \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Authorisation is not authentication

Authentication answers "who are you"; authorisation answers "may you do this". Many breaches are logged-in users reading other users' data \u2014 **IDOR** (Insecure Direct Object Reference): \`/api/invoices/1024\` works for invoice 1025 too.

Every request must verify ownership on the server:

\`\`\`ts
const invoice = await db.one('SELECT * FROM invoices WHERE id = ? AND user_id = ?', [id, req.user.id]);
if (!invoice) return res.status(404).json({ error: 'not_found' });
\`\`\`

Returning 404 instead of 403 avoids confirming that the record exists.

## Authentication mistakes to avoid

- Storing passwords with MD5/SHA1 \u2014 use scrypt, bcrypt or Argon2 with a salt.
- Different error messages for unknown email vs wrong password \u2014 enables enumeration.
- No rate limiting on login \u2014 enables credential stuffing.
- Sessions that never expire or do not rotate on login.
- Client-side role checks only; roles must be enforced server-side.
- Password reset tokens that never expire or are reused.

## Role checks

Centralise authorisation in middleware, not in each handler, so a forgotten route cannot silently allow admin actions. Audit privileged actions with actor, target, time and IP.`,
            contentMl: `## \u0D05\u0D27\u0D3F\u0D15\u0D3E\u0D30\u0D02 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D28\u0D32\u0D4D\u0D32

\u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D7E \u0D06\u0D30\u0D3E\u0D23\u0D4D" \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D2A\u0D31\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41; \u0D05\u0D27\u0D3F\u0D15\u0D3E\u0D30\u0D02 "\u0D07\u0D24\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D2E\u0D4B" \u0D0E\u0D28\u0D4D\u0D28\u0D4D. \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D7E \u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D30\u0D41\u0D1F\u0D46 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3E\u0D23\u0D4D \u0D2A\u0D32 \u0D32\u0D02\u0D18\u0D28\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u2014 **IDOR**: \`/api/invoices/1024\` 1025-\u0D28\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.

\u0D13\u0D30\u0D4B \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D2F\u0D41\u0D02 \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02:

\`\`\`ts
const invoice = await db.one('SELECT * FROM invoices WHERE id = ? AND user_id = ?', [id, req.user.id]);
if (!invoice) return res.status(404).json({ error: 'not_found' });
\`\`\`

\u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D4D \u0D09\u0D23\u0D4D\u0D1F\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B 403-\u0D28\u0D4D \u0D2A\u0D15\u0D30\u0D02 404 \u0D28\u0D7D\u0D15\u0D41\u0D15.

## \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D23\u0D4D\u0D1F \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E

- MD5/SHA1 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D39\u0D3E\u0D37\u0D3F\u0D02\u0D17\u0D4D \u2014 scrypt, bcrypt, Argon2 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
- \u0D05\u0D1C\u0D4D\u0D1E\u0D3E\u0D24 \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D32\u0D3F\u0D28\u0D41\u0D02 \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D2F \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D3F\u0D28\u0D41\u0D02 \u0D35\u0D4D\u0D2F\u0D24\u0D4D\u0D2F\u0D38\u0D4D\u0D24 \u0D2A\u0D3F\u0D36\u0D15\u0D41\u0D15\u0D7E \u2014 \u0D0E\u0D23\u0D4D\u0D23\u0D7D \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.
- \u0D32\u0D4B\u0D17\u0D3F\u0D28\u0D3F\u0D7D \u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D2E\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24\u0D24\u0D4D.
- \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D3E\u0D24\u0D4D\u0D24 \u0D38\u0D46\u0D37\u0D28\u0D41\u0D15\u0D7E.
- \u0D15\u0D4D\u0D32\u0D2F\u0D28\u0D4D\u0D31\u0D4D \u0D38\u0D48\u0D21\u0D4D \u0D31\u0D4B\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02; \u0D31\u0D4B\u0D33\u0D41\u0D15\u0D7E \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D \u0D28\u0D3F\u0D7C\u0D2C\u0D28\u0D4D\u0D27\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D23\u0D02.`,
            exerciseEn: "In this app, create two accounts and try to open the other user's conversation by ID. Confirm the API returns not found, then read the route code that enforces it.",
            exerciseMl: "\u0D08 \u0D06\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D30\u0D23\u0D4D\u0D1F\u0D4D \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D4D\u0D15\u0D3F \u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D30\u0D41 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D38\u0D02\u0D2D\u0D3E\u0D37\u0D23\u0D02 ID \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D24\u0D41\u0D31\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. API not found \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D3F \u0D05\u0D24\u0D4D \u0D28\u0D3F\u0D7C\u0D2C\u0D28\u0D4D\u0D27\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D15\u0D4B\u0D21\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
            revisionEn: "- Enforce ownership on every request\n- 404 for other users' records\n- Centralise role checks; audit privileged actions",
            revisionMl: "- \u0D13\u0D30\u0D4B \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D2F\u0D3F\u0D32\u0D41\u0D02 \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D30\u0D41\u0D1F\u0D46 \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D 404\n- \u0D31\u0D4B\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D15\u0D47\u0D28\u0D4D\u0D26\u0D4D\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15; \u0D2A\u0D4D\u0D30\u0D3F\u0D35\u0D3F\u0D32\u0D47\u0D1C\u0D4D\u0D21\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D19\u0D4D\u0D19\u0D7E \u0D13\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15",
            minutes: 18
          }
        ]
      }
    ],
    quiz: {
      titleEn: "Web security assessment",
      titleMl: "\u0D35\u0D46\u0D2C\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D02",
      passScore: 70,
      questions: [
        {
          promptEn: "Which change fixes SQL injection?",
          promptMl: "SQL \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D2A\u0D30\u0D3F\u0D39\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D02 \u0D0F\u0D24\u0D4D?",
          optionsEn: ["Escaping quotes manually", "Parameterised queries", "Hiding error messages", "Renaming the table"],
          optionsMl: ["\u0D15\u0D4D\u0D35\u0D4B\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D38\u0D4D\u0D35\u0D2F\u0D02 \u0D0E\u0D38\u0D4D\u0D15\u0D47\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15", "\u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D\u0D21\u0D4D \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D15\u0D7E", "\u0D2A\u0D3F\u0D36\u0D15\u0D4D \u0D38\u0D28\u0D4D\u0D26\u0D47\u0D36\u0D19\u0D4D\u0D19\u0D7E \u0D12\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D1F\u0D47\u0D2C\u0D3F\u0D7E \u0D2A\u0D47\u0D30\u0D41\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15"],
          correctIndex: 1,
          explanationEn: "Parameterisation separates code from data.",
          explanationMl: "\u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D47\u0D37\u0D7B \u0D15\u0D4B\u0D21\u0D41\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D41\u0D02 \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "What does SameSite=Lax prevent?",
          promptMl: "SameSite=Lax \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41?",
          optionsEn: ["SQL injection", "Most cross-site POST requests", "Weak passwords", "Port scanning"],
          optionsMl: ["SQL \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B", "\u0D2E\u0D3F\u0D15\u0D4D\u0D15 \u0D15\u0D4D\u0D30\u0D4B\u0D38\u0D4D-\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D POST \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E", "\u0D26\u0D41\u0D7C\u0D2C\u0D32 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D15\u0D7E", "\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D3F\u0D02\u0D17\u0D4D"],
          correctIndex: 1,
          explanationEn: "It limits cookies on cross-site requests, mitigating CSRF.",
          explanationMl: "\u0D15\u0D4D\u0D30\u0D4B\u0D38\u0D4D-\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D33\u0D3F\u0D7D \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D7E \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D3F CSRF \u0D15\u0D41\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "An attacker can read another user's invoice by changing the ID. This is:",
          promptMl: "ID \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F \u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D30\u0D41 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D07\u0D7B\u0D35\u0D4B\u0D2F\u0D4D\u0D38\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02. \u0D07\u0D24\u0D4D:",
          optionsEn: ["XSS", "IDOR / broken access control", "CSRF", "Race condition"],
          optionsMl: ["XSS", "IDOR / \u0D24\u0D15\u0D7C\u0D28\u0D4D\u0D28 \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D15\u0D7A\u0D1F\u0D4D\u0D30\u0D4B\u0D7E", "CSRF", "\u0D31\u0D47\u0D38\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D40\u0D37\u0D7B"],
          correctIndex: 1,
          explanationEn: "Missing server-side ownership checks cause IDOR.",
          explanationMl: "\u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D38\u0D48\u0D21\u0D4D \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24\u0D24\u0D4D IDOR \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "Which header blocks inline injected scripts?",
          promptMl: "\u0D07\u0D7B\u0D32\u0D48\u0D7B \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D1F\u0D4D \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28 \u0D39\u0D46\u0D21\u0D7C?",
          optionsEn: ["Content-Security-Policy", "Accept-Language", "Cache-Control", "ETag"],
          optionsMl: ["Content-Security-Policy", "Accept-Language", "Cache-Control", "ETag"],
          correctIndex: 0,
          explanationEn: "CSP without unsafe-inline blocks inline script execution.",
          explanationMl: "unsafe-inline \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 CSP \u0D07\u0D7B\u0D32\u0D48\u0D7B \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "What is the safest way to render user comments in a React app?",
          promptMl: "React \u0D06\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D43 \u0D15\u0D2E\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D31\u0D46\u0D7B\u0D21\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D35\u0D34\u0D3F?",
          optionsEn: ["dangerouslySetInnerHTML", "Render as a normal {text} child", "document.write", "eval"],
          optionsMl: ["dangerouslySetInnerHTML", "\u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 {text} \u0D1A\u0D48\u0D7D\u0D21\u0D3E\u0D2F\u0D3F \u0D31\u0D46\u0D7B\u0D21\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15", "document.write", "eval"],
          correctIndex: 1,
          explanationEn: "React escapes text children automatically.",
          explanationMl: "React \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D48\u0D7D\u0D21\u0D41\u0D15\u0D7E \u0D38\u0D4D\u0D35\u0D2F\u0D02 \u0D0E\u0D38\u0D4D\u0D15\u0D47\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41."
        }
      ]
    }
  },
  {
    slug: "ethical-hacking",
    level: "advanced",
    titleEn: "Ethical Hacking Methodology",
    titleMl: "\u0D0E\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D7D \u0D39\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D \u0D30\u0D40\u0D24\u0D3F\u0D36\u0D3E\u0D38\u0D4D\u0D24\u0D4D\u0D30\u0D02",
    summaryEn: "Scoped, legal testing from reconnaissance to reporting.",
    summaryMl: "\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D48\u0D38\u0D7B\u0D38\u0D4D \u0D2E\u0D41\u0D24\u0D7D \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D02\u0D17\u0D4D \u0D35\u0D30\u0D46 \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D28\u0D3F\u0D2F\u0D2E\u0D2A\u0D30\u0D2E\u0D3E\u0D2F \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28.",
    icon: "target",
    orderIndex: 5,
    modules: [
      {
        titleEn: "The engagement",
        titleMl: "\u0D0E\u0D7B\u0D17\u0D47\u0D1C\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D",
        summaryEn: "Scope, reconnaissance and analysis inside the rules.",
        summaryMl: "\u0D28\u0D3F\u0D2F\u0D2E\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D, \u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D48\u0D38\u0D7B\u0D38\u0D4D, \u0D35\u0D3F\u0D36\u0D15\u0D32\u0D28\u0D02.",
        lessons: [
          {
            slug: "recon",
            titleEn: "Reconnaissance and enumeration",
            titleMl: "\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D48\u0D38\u0D7B\u0D38\u0D41\u0D02 \u0D0E\u0D23\u0D4D\u0D23\u0D32\u0D41\u0D02",
            objectivesEn: "- Separate passive from active reconnaissance\n- Choose the least intrusive technique\n- Document findings without touching data",
            objectivesMl: "- \u0D2A\u0D3E\u0D38\u0D3F\u0D35\u0D4D, \u0D06\u0D15\u0D4D\u0D1F\u0D40\u0D35\u0D4D \u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D48\u0D38\u0D7B\u0D38\u0D4D \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D07\u0D1F\u0D2A\u0D46\u0D1F\u0D7D \u0D09\u0D33\u0D4D\u0D33 \u0D30\u0D40\u0D24\u0D3F \u0D24\u0D3F\u0D30\u0D1E\u0D4D\u0D1E\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D24\u0D4A\u0D1F\u0D3E\u0D24\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D32\u0D41\u0D15\u0D7E \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15",
            contentEn: `## Passive first

Passive reconnaissance gathers public information without touching the target: certificate transparency logs, DNS records, public code repositories, job postings that reveal technology, and search engines. It is low risk and often reveals the most.

Active reconnaissance sends traffic to the target: port scans, banner grabbing, directory discovery. It is only legal inside an authorised scope, and it is noisy.

## A professional order

1. Confirm scope in writing; note exact domains and IP ranges.
2. Passive: DNS, certificates, public metadata, leaked credentials (only to notify the owner).
3. Active, low intensity: service identification on a small number of hosts.
4. Targeted: only the services in scope, with rate limits.
5. Stop and report if you find sensitive data \u2014 do not download it.

## Recording

Keep a timestamped log of every command, target and result. The report is the product; the exploit is evidence. If you cannot explain how you found something, the client cannot fix it.

## Ethics reminder

Enumeration techniques are identical for attackers and defenders. The difference is authorisation, restraint and disclosure \u2014 not tool choice.`,
            contentMl: `## \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D2A\u0D3E\u0D38\u0D3F\u0D35\u0D4D

\u0D2A\u0D3E\u0D38\u0D3F\u0D35\u0D4D \u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D48\u0D38\u0D7B\u0D38\u0D4D \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D46 \u0D24\u0D4A\u0D1F\u0D3E\u0D24\u0D46 \u0D2A\u0D4A\u0D24\u0D41 \u0D35\u0D3F\u0D35\u0D30\u0D19\u0D4D\u0D19\u0D7E \u0D36\u0D47\u0D16\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41: \u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D1F\u0D4D\u0D30\u0D3E\u0D7B\u0D38\u0D4D\u0D2A\u0D30\u0D7B\u0D38\u0D3F \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E, DNS \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D41\u0D15\u0D7E, \u0D2A\u0D4A\u0D24\u0D41 \u0D15\u0D4B\u0D21\u0D4D \u0D31\u0D3F\u0D2A\u0D4B\u0D38\u0D3F\u0D31\u0D4D\u0D31\u0D31\u0D3F\u0D15\u0D7E, \u0D38\u0D3E\u0D19\u0D4D\u0D15\u0D47\u0D24\u0D3F\u0D15\u0D35\u0D3F\u0D26\u0D4D\u0D2F \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28 \u0D1C\u0D4B\u0D32\u0D3F \u0D2A\u0D30\u0D38\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E, \u0D38\u0D46\u0D7C\u0D1A\u0D4D\u0D1A\u0D4D \u0D0E\u0D7B\u0D1C\u0D3F\u0D28\u0D41\u0D15\u0D7E. \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D05\u0D2A\u0D15\u0D1F\u0D02, \u0D2A\u0D32\u0D2A\u0D4D\u0D2A\u0D4B\u0D34\u0D41\u0D02 \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2A\u0D4D\u0D30\u0D26\u0D02.

\u0D06\u0D15\u0D4D\u0D1F\u0D40\u0D35\u0D4D \u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D48\u0D38\u0D7B\u0D38\u0D4D \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D1F\u0D4D\u0D30\u0D3E\u0D2B\u0D3F\u0D15\u0D4D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41: \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D4D\u0D15\u0D3E\u0D7B, \u0D2C\u0D3E\u0D28\u0D7C \u0D17\u0D4D\u0D30\u0D3E\u0D2C\u0D3F\u0D02\u0D17\u0D4D, \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D7D. \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D28\u0D3F\u0D2F\u0D2E\u0D2A\u0D30\u0D02, \u0D36\u0D2C\u0D4D\u0D26\u0D2E\u0D41\u0D33\u0D4D\u0D33\u0D24\u0D41\u0D02.

## \u0D2A\u0D4D\u0D30\u0D4A\u0D2B\u0D37\u0D23\u0D7D \u0D15\u0D4D\u0D30\u0D2E\u0D02

1. \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D02 \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15; \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D41\u0D15\u0D33\u0D41\u0D02 IP \u0D36\u0D4D\u0D30\u0D47\u0D23\u0D3F\u0D15\u0D33\u0D41\u0D02 \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15.
2. \u0D2A\u0D3E\u0D38\u0D3F\u0D35\u0D4D: DNS, \u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E, \u0D2A\u0D4A\u0D24\u0D41 \u0D2E\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D21\u0D3E\u0D31\u0D4D\u0D31.
3. \u0D06\u0D15\u0D4D\u0D1F\u0D40\u0D35\u0D4D, \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D24\u0D40\u0D35\u0D4D\u0D30\u0D24: \u0D15\u0D41\u0D31\u0D1A\u0D4D\u0D1A\u0D4D \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D7D.
4. \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D2C\u0D26\u0D4D\u0D27\u0D02: \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D3F\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02, \u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D2E\u0D3F\u0D31\u0D4D\u0D31\u0D4B\u0D1F\u0D46.
5. \u0D38\u0D02\u0D35\u0D47\u0D26\u0D28\u0D15\u0D4D\u0D37\u0D2E \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D15\u0D23\u0D4D\u0D1F\u0D3E\u0D7D \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D3F \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15 \u2014 \u0D21\u0D57\u0D7A\u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D.

## \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D7D

\u0D13\u0D30\u0D4B \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D, \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D02, \u0D2B\u0D32\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D41\u0D1F\u0D46 \u0D38\u0D2E\u0D2F\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D32\u0D4B\u0D17\u0D4D \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D3E\u0D23\u0D4D \u0D09\u0D7D\u0D2A\u0D4D\u0D2A\u0D28\u0D4D\u0D28\u0D02; \u0D1A\u0D42\u0D37\u0D23\u0D02 \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02.`,
            exerciseEn: "Perform passive reconnaissance on a domain you own: list DNS records, certificate history and public technology hints. Do not send any packets to it.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24\u0D2F\u0D3F\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D3F\u0D7D \u0D2A\u0D3E\u0D38\u0D3F\u0D35\u0D4D \u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D48\u0D38\u0D7B\u0D38\u0D4D \u0D28\u0D1F\u0D24\u0D4D\u0D24\u0D41\u0D15: DNS \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D41\u0D15\u0D7E, \u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D30\u0D3F\u0D24\u0D4D\u0D30\u0D02, \u0D2A\u0D4A\u0D24\u0D41 \u0D38\u0D3E\u0D19\u0D4D\u0D15\u0D47\u0D24\u0D3F\u0D15 \u0D38\u0D42\u0D1A\u0D28\u0D15\u0D7E. \u0D05\u0D24\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D.",
            revisionEn: "- Passive before active\n- Stay inside written scope, rate-limit active tests\n- Log everything; never exfiltrate data",
            revisionMl: "- \u0D06\u0D15\u0D4D\u0D1F\u0D40\u0D35\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D2A\u0D3E\u0D38\u0D3F\u0D35\u0D4D\n- \u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D28\u0D3F\u0D7D\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D06\u0D15\u0D4D\u0D1F\u0D40\u0D35\u0D4D \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D2E\u0D3F\u0D31\u0D4D\u0D31\u0D4D\n- \u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D02 \u0D32\u0D4B\u0D17\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15; \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D2A\u0D41\u0D31\u0D24\u0D4D\u0D24\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D",
            minutes: 18
          },
          {
            slug: "vulnerability-analysis",
            titleEn: "Vulnerability analysis and safe validation",
            titleMl: "\u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D35\u0D3F\u0D36\u0D15\u0D32\u0D28\u0D35\u0D41\u0D02 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D23\u0D35\u0D41\u0D02",
            objectivesEn: "- Triage scanner output\n- Validate a finding without harm\n- Rate severity with CVSS logic",
            objectivesMl: "- \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D7C \u0D2B\u0D32\u0D19\u0D4D\u0D19\u0D7E \u0D1F\u0D4D\u0D30\u0D3F\u0D2F\u0D47\u0D1C\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\n- \u0D39\u0D3E\u0D28\u0D3F \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D7D \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- CVSS \u0D32\u0D4B\u0D1C\u0D3F\u0D15\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D24\u0D40\u0D35\u0D4D\u0D30\u0D24 \u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Scanners are hints, not verdicts

A scanner reports possible issues. Your job is to confirm exploitability and real impact \u2014 or mark it as a false positive with evidence.

Safe validation rules:

- Use the minimum proof: a single request, a benign payload such as \`<script>alert(document.domain)</script>\` in a lab, never destructive commands.
- Never modify, delete or exfiltrate real data.
- Never test denial of service.
- Stop immediately if you hit production data or another tenant.

## Severity

Think in terms of **impact \xD7 likelihood**:

- **Critical** \u2014 pre-auth remote compromise or mass data exposure.
- **High** \u2014 authenticated admin takeover, sensitive data access.
- **Medium** \u2014 requires user interaction or limited data exposure.
- **Low** \u2014 information leakage with little direct impact.
- **Informational** \u2014 hardening advice.

CVSS formalises this, but the business context decides the priority: a medium finding on the payment path may outrank a high finding on an unused test server.

## Reporting a finding

Include: title, severity, affected asset, reproduction steps, evidence (redacted), impact in business terms, and a concrete remediation with references. A finding the developer cannot reproduce is a finding that will not be fixed.`,
            contentMl: `## \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D31\u0D41\u0D15\u0D7E \u0D38\u0D42\u0D1A\u0D28\u0D15\u0D33\u0D3E\u0D23\u0D4D, \u0D35\u0D3F\u0D27\u0D3F\u0D15\u0D33\u0D32\u0D4D\u0D32

\u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D7C \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D2A\u0D4D\u0D30\u0D36\u0D4D\u0D28\u0D19\u0D4D\u0D19\u0D7E \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D1A\u0D42\u0D37\u0D23\u0D15\u0D4D\u0D37\u0D2E\u0D24\u0D2F\u0D41\u0D02 \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D06\u0D18\u0D3E\u0D24\u0D35\u0D41\u0D02 \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D2F\u0D4B \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4B\u0D1F\u0D46 false positive \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D05\u0D1F\u0D2F\u0D3E\u0D33\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15\u0D2F\u0D4B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.

\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D23 \u0D28\u0D3F\u0D2F\u0D2E\u0D19\u0D4D\u0D19\u0D7E:

- \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D: \u0D12\u0D30\u0D41 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28, \u0D32\u0D3E\u0D2C\u0D3F\u0D7D \`<script>alert(document.domain)</script>\` \u0D2A\u0D4B\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D26\u0D4B\u0D37\u0D15\u0D30\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D2A\u0D47\u0D32\u0D4B\u0D21\u0D4D.
- \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D30\u0D41\u0D24\u0D4D, \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D, \u0D2A\u0D41\u0D31\u0D24\u0D4D\u0D24\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D.
- DoS \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D2A\u0D30\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D.
- \u0D2A\u0D4D\u0D30\u0D4A\u0D21\u0D15\u0D4D\u0D37\u0D7B \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D4B \u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D30\u0D41 \u0D1F\u0D46\u0D28\u0D28\u0D4D\u0D31\u0D4B \u0D15\u0D23\u0D4D\u0D1F\u0D3E\u0D7D \u0D09\u0D1F\u0D7B \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15.

## \u0D24\u0D40\u0D35\u0D4D\u0D30\u0D24

**\u0D06\u0D18\u0D3E\u0D24\u0D02 \xD7 \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D24** \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D1A\u0D3F\u0D28\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15:

- **Critical** \u2014 \u0D2A\u0D4D\u0D30\u0D40-\u0D13\u0D24\u0D4D \u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D15\u0D4B\u0D02\u0D2A\u0D4D\u0D30\u0D4A\u0D2E\u0D48\u0D38\u0D4D, \u0D35\u0D7B \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D7D.
- **High** \u2014 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D31\u0D4D\u0D31\u0D21\u0D4D \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B \u0D0F\u0D31\u0D4D\u0D31\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D7D, \u0D38\u0D02\u0D35\u0D47\u0D26\u0D28\u0D15\u0D4D\u0D37\u0D2E \u0D21\u0D3E\u0D31\u0D4D\u0D31.
- **Medium** \u2014 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D43 \u0D07\u0D1F\u0D2A\u0D46\u0D1F\u0D7D \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D02 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24 \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D7D.
- **Low** \u2014 \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D28\u0D47\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D33\u0D4D\u0D33 \u0D06\u0D18\u0D3E\u0D24\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D35\u0D3F\u0D35\u0D30 \u0D1A\u0D4B\u0D7C\u0D1A\u0D4D\u0D1A.
- **Informational** \u2014 \u0D39\u0D3E\u0D7C\u0D21\u0D28\u0D3F\u0D02\u0D17\u0D4D \u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D02.`,
            exerciseEn: "Take one finding from the Code Analyzer, write it as a mini report: severity, evidence, impact, fix, and how you would verify the fix.",
            exerciseMl: "\u0D15\u0D4B\u0D21\u0D4D \u0D05\u0D28\u0D32\u0D48\u0D38\u0D31\u0D3F\u0D32\u0D46 \u0D12\u0D30\u0D41 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D7D \u0D0E\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D4D \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15: \u0D24\u0D40\u0D35\u0D4D\u0D30\u0D24, \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D, \u0D06\u0D18\u0D3E\u0D24\u0D02, \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02, \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02 \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02.",
            revisionEn: "- Confirm findings with minimal, non-destructive proof\n- Severity = impact \xD7 likelihood, adjusted by business context\n- Reports must be reproducible",
            revisionMl: "- \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E, \u0D28\u0D36\u0D40\u0D15\u0D30\u0D23\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4B\u0D1F\u0D46 \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D24\u0D40\u0D35\u0D4D\u0D30\u0D24 = \u0D06\u0D18\u0D3E\u0D24\u0D02 \xD7 \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D24, \u0D2C\u0D3F\u0D38\u0D3F\u0D28\u0D38\u0D4D \u0D38\u0D28\u0D4D\u0D26\u0D7C\u0D2D\u0D24\u0D4D\u0D24\u0D4B\u0D1F\u0D46\n- \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D2A\u0D41\u0D28\u0D7C\u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3E\u0D15\u0D23\u0D02",
            minutes: 16
          }
        ]
      },
      {
        titleEn: "Disclosure",
        titleMl: "\u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D7D",
        summaryEn: "Reporting responsibly and fixing sustainably.",
        summaryMl: "\u0D09\u0D24\u0D4D\u0D24\u0D30\u0D35\u0D3E\u0D26\u0D3F\u0D24\u0D4D\u0D24\u0D24\u0D4D\u0D24\u0D4B\u0D1F\u0D46 \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, \u0D38\u0D41\u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D2E\u0D3E\u0D2F\u0D3F \u0D2A\u0D30\u0D3F\u0D39\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
        lessons: [
          {
            slug: "responsible-disclosure",
            titleEn: "Responsible disclosure",
            titleMl: "\u0D09\u0D24\u0D4D\u0D24\u0D30\u0D35\u0D3E\u0D26\u0D3F\u0D24\u0D4D\u0D24\u0D2A\u0D30\u0D2E\u0D3E\u0D2F \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D7D",
            objectivesEn: "- Follow a coordinated disclosure timeline\n- Write a clear vulnerability report\n- Handle disagreement and delays professionally",
            objectivesMl: "- \u0D15\u0D4B\u0D7C\u0D21\u0D3F\u0D28\u0D47\u0D31\u0D4D\u0D31\u0D21\u0D4D \u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D4D\u0D32\u0D4B\u0D37\u0D7C \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B \u0D2A\u0D3F\u0D28\u0D4D\u0D24\u0D41\u0D1F\u0D30\u0D41\u0D15\n- \u0D35\u0D4D\u0D2F\u0D15\u0D4D\u0D24\u0D2E\u0D3E\u0D2F \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15\n- \u0D05\u0D2D\u0D3F\u0D2A\u0D4D\u0D30\u0D3E\u0D2F\u0D35\u0D4D\u0D2F\u0D24\u0D4D\u0D2F\u0D3E\u0D38\u0D35\u0D41\u0D02 \u0D15\u0D3E\u0D32\u0D24\u0D3E\u0D2E\u0D38\u0D35\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D4A\u0D2B\u0D37\u0D23\u0D32\u0D3E\u0D2F\u0D3F \u0D15\u0D48\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15",
            contentEn: `## The timeline

1. **Report privately** through the vendor's security contact, not social media.
2. **Give time to fix** \u2014 commonly 90 days, shorter for actively exploited issues.
3. **Coordinate** the disclosure date and the technical detail published.
4. **Publish** after a fix, or after the agreed deadline, without weaponised exploit code.
5. **Credit** the vendor's response fairly.

## What to include

- A short title and severity estimate.
- Affected product, version and configuration.
- Clear reproduction steps with a harmless proof.
- Impact in business terms.
- Suggested remediation and references.

## When it goes wrong

Vendors may deny, delay or respond poorly. Stay professional: keep a dated record, escalate through a CERT or the vendor's bug bounty programme, and avoid publishing user data. Never use the vulnerability for unauthorised access \u2014 that converts research into a crime.

## Bug bounty reality

Read the programme scope carefully. Out-of-scope findings, automated scanner spam and duplicate reports waste everyone's time. Quality reports with clear impact get paid; noise does not.`,
            contentMl: `## \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B

1. **\u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F\u0D3F \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15** \u0D35\u0D46\u0D23\u0D4D\u0D1F\u0D31\u0D41\u0D1F\u0D46 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D15\u0D4B\u0D7A\u0D1F\u0D3E\u0D15\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D, \u0D38\u0D4B\u0D37\u0D4D\u0D2F\u0D7D \u0D2E\u0D40\u0D21\u0D3F\u0D2F\u0D2F\u0D3F\u0D7D \u0D05\u0D32\u0D4D\u0D32.
2. **\u0D2A\u0D30\u0D3F\u0D39\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D38\u0D2E\u0D2F\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D15** \u2014 \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 90 \u0D26\u0D3F\u0D35\u0D38\u0D02, \u0D38\u0D1C\u0D40\u0D35 \u0D1A\u0D42\u0D37\u0D23\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D15\u0D41\u0D31\u0D35\u0D4D.
3. **\u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D7D \u0D24\u0D40\u0D2F\u0D24\u0D3F\u0D2F\u0D41\u0D02** \u0D2A\u0D4D\u0D30\u0D38\u0D3F\u0D26\u0D4D\u0D27\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D3E\u0D19\u0D4D\u0D15\u0D47\u0D24\u0D3F\u0D15 \u0D35\u0D3F\u0D35\u0D30\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D0F\u0D15\u0D4B\u0D2A\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
4. **\u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D36\u0D47\u0D37\u0D02 \u0D2A\u0D4D\u0D30\u0D38\u0D3F\u0D26\u0D4D\u0D27\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15**, \u0D06\u0D2F\u0D41\u0D27\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D0E\u0D15\u0D4D\u0D38\u0D4D\u0D2A\u0D4D\u0D32\u0D4B\u0D2F\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D15\u0D4B\u0D21\u0D4D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46.
5. \u0D35\u0D46\u0D23\u0D4D\u0D1F\u0D31\u0D41\u0D1F\u0D46 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D28\u0D4D\u0D2F\u0D3E\u0D2F\u0D2E\u0D3E\u0D2F \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D15.

## \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D09\u0D7E\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D23\u0D02

- \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D36\u0D40\u0D7C\u0D37\u0D15\u0D35\u0D41\u0D02 \u0D24\u0D40\u0D35\u0D4D\u0D30\u0D24 \u0D15\u0D23\u0D15\u0D4D\u0D15\u0D41\u0D02.
- \u0D2C\u0D3E\u0D27\u0D3F\u0D1A\u0D4D\u0D1A \u0D09\u0D7D\u0D2A\u0D4D\u0D2A\u0D28\u0D4D\u0D28\u0D02, \u0D2A\u0D24\u0D3F\u0D2A\u0D4D\u0D2A\u0D4D, \u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D31\u0D47\u0D37\u0D7B.
- \u0D26\u0D4B\u0D37\u0D15\u0D30\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4B\u0D1F\u0D46 \u0D35\u0D4D\u0D2F\u0D15\u0D4D\u0D24\u0D2E\u0D3E\u0D2F \u0D2A\u0D41\u0D28\u0D7C\u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3E\u0D23 \u0D18\u0D1F\u0D4D\u0D1F\u0D19\u0D4D\u0D19\u0D7E.
- \u0D2C\u0D3F\u0D38\u0D3F\u0D28\u0D38\u0D4D \u0D05\u0D7C\u0D24\u0D4D\u0D25\u0D24\u0D4D\u0D24\u0D3F\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D06\u0D18\u0D3E\u0D24\u0D02.
- \u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D3F\u0D1A\u0D4D\u0D1A \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02.

## \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E

\u0D35\u0D46\u0D23\u0D4D\u0D1F\u0D7C \u0D28\u0D3F\u0D37\u0D47\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02, \u0D35\u0D48\u0D15\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02. \u0D2A\u0D4D\u0D30\u0D4A\u0D2B\u0D37\u0D23\u0D32\u0D3E\u0D2F\u0D3F \u0D28\u0D3F\u0D7D\u0D15\u0D4D\u0D15\u0D41\u0D15: \u0D24\u0D40\u0D2F\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D30\u0D47\u0D16 \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, CERT \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2C\u0D17\u0D4D \u0D2C\u0D57\u0D23\u0D4D\u0D1F\u0D3F \u0D35\u0D34\u0D3F \u0D0E\u0D38\u0D4D\u0D15\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D43 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D2A\u0D4D\u0D30\u0D38\u0D3F\u0D26\u0D4D\u0D27\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D. \u0D05\u0D28\u0D27\u0D3F\u0D15\u0D43\u0D24 \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D3F\u0D28\u0D4D \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D.`,
            exerciseEn: "Draft a disclosure email for a hypothetical finding in your own project, including severity, reproduction, impact and a fix timeline.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D2A\u0D4D\u0D30\u0D4B\u0D1C\u0D15\u0D4D\u0D1F\u0D3F\u0D32\u0D46 \u0D38\u0D3E\u0D19\u0D4D\u0D15\u0D7D\u0D2A\u0D4D\u0D2A\u0D3F\u0D15 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D32\u0D3F\u0D28\u0D4D \u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D4D\u0D32\u0D4B\u0D37\u0D7C \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D24\u0D2F\u0D4D\u0D2F\u0D3E\u0D31\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15: \u0D24\u0D40\u0D35\u0D4D\u0D30\u0D24, \u0D2A\u0D41\u0D28\u0D7C\u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3E\u0D23\u0D02, \u0D06\u0D18\u0D3E\u0D24\u0D02, \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30 \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B.",
            revisionEn: "- Private report, agreed timeline, coordinated publication\n- Professional tone regardless of vendor response\n- Never exploit beyond proof",
            revisionMl: "- \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D, \u0D0F\u0D15\u0D4B\u0D2A\u0D3F\u0D24 \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B, \u0D0F\u0D15\u0D4B\u0D2A\u0D3F\u0D24 \u0D2A\u0D4D\u0D30\u0D38\u0D3F\u0D26\u0D4D\u0D27\u0D40\u0D15\u0D30\u0D23\u0D02\n- \u0D35\u0D46\u0D23\u0D4D\u0D1F\u0D7C \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23\u0D02 \u0D0E\u0D28\u0D4D\u0D24\u0D3E\u0D2F\u0D3E\u0D32\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D4A\u0D2B\u0D37\u0D23\u0D7D\n- \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D3F\u0D28\u0D2A\u0D4D\u0D2A\u0D41\u0D31\u0D02 \u0D1A\u0D42\u0D37\u0D23\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D",
            minutes: 14
          }
        ]
      }
    ],
    quiz: {
      titleEn: "Ethical hacking assessment",
      titleMl: "\u0D0E\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D7D \u0D39\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D02",
      passScore: 70,
      questions: [
        {
          promptEn: "Which activity is passive reconnaissance?",
          promptMl: "\u0D0F\u0D24\u0D3E\u0D23\u0D4D \u0D2A\u0D3E\u0D38\u0D3F\u0D35\u0D4D \u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D48\u0D38\u0D7B\u0D38\u0D4D?",
          optionsEn: ["Port scanning the target", "Reading certificate transparency logs", "Sending crafted requests", "Brute forcing a login"],
          optionsMl: ["\u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D4D\u0D15\u0D3E\u0D7B", "\u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D1F\u0D4D\u0D30\u0D3E\u0D7B\u0D38\u0D4D\u0D2A\u0D30\u0D7B\u0D38\u0D3F \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D15\u0D4D\u0D30\u0D3E\u0D2B\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D2C\u0D4D\u0D30\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D2B\u0D4B\u0D34\u0D4D\u0D38\u0D4D"],
          correctIndex: 1,
          explanationEn: "It uses public data without touching the target.",
          explanationMl: "\u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D46 \u0D24\u0D4A\u0D1F\u0D3E\u0D24\u0D46 \u0D2A\u0D4A\u0D24\u0D41 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "What is the safest way to validate an XSS finding?",
          promptMl: "XSS \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D7D \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D35\u0D34\u0D3F?",
          optionsEn: ["Steal a session cookie", "Use a harmless alert payload in a lab", "Deface the page", "Launch a DoS"],
          optionsMl: ["\u0D38\u0D46\u0D37\u0D7B \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F \u0D2E\u0D4B\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D32\u0D3E\u0D2C\u0D3F\u0D7D \u0D26\u0D4B\u0D37\u0D15\u0D30\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 alert \u0D2A\u0D47\u0D32\u0D4B\u0D21\u0D4D", "\u0D2A\u0D47\u0D1C\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15", "DoS \u0D06\u0D30\u0D02\u0D2D\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15"],
          correctIndex: 1,
          explanationEn: "Minimum proof, no harm, no data access.",
          explanationMl: "\u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D, \u0D39\u0D3E\u0D28\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32, \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D07\u0D32\u0D4D\u0D32."
        },
        {
          promptEn: "Typical coordinated disclosure window?",
          promptMl: "\u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D15\u0D4B\u0D7C\u0D21\u0D3F\u0D28\u0D47\u0D31\u0D4D\u0D31\u0D21\u0D4D \u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D4D\u0D32\u0D4B\u0D37\u0D7C \u0D15\u0D3E\u0D32\u0D2F\u0D33\u0D35\u0D4D?",
          optionsEn: ["Same day", "About 90 days", "5 years", "Never"],
          optionsMl: ["\u0D05\u0D24\u0D47 \u0D26\u0D3F\u0D35\u0D38\u0D02", "\u0D0F\u0D15\u0D26\u0D47\u0D36\u0D02 90 \u0D26\u0D3F\u0D35\u0D38\u0D02", "5 \u0D35\u0D7C\u0D37\u0D02", "\u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02"],
          correctIndex: 1,
          explanationEn: "90 days is the common industry norm.",
          explanationMl: "90 \u0D26\u0D3F\u0D35\u0D38\u0D02 \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D35\u0D4D\u0D2F\u0D35\u0D38\u0D3E\u0D2F \u0D2E\u0D3E\u0D28\u0D26\u0D23\u0D4D\u0D21\u0D2E\u0D3E\u0D23\u0D4D."
        }
      ]
    }
  },
  {
    slug: "defensive-operations",
    level: "professional",
    titleEn: "Defensive Operations",
    titleMl: "\u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D19\u0D4D\u0D19\u0D7E",
    summaryEn: "Detect, respond and harden like a blue team.",
    summaryMl: "\u0D2C\u0D4D\u0D32\u0D42 \u0D1F\u0D40\u0D02 \u0D2A\u0D4B\u0D32\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15, \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D39\u0D3E\u0D7C\u0D21\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.",
    icon: "radar",
    orderIndex: 6,
    modules: [
      {
        titleEn: "Detection and response",
        titleMl: "\u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D32\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23\u0D35\u0D41\u0D02",
        summaryEn: "Logs, signals and the incident lifecycle.",
        summaryMl: "\u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E, \u0D38\u0D3F\u0D17\u0D4D\u0D28\u0D32\u0D41\u0D15\u0D7E, \u0D07\u0D7B\u0D38\u0D3F\u0D21\u0D28\u0D4D\u0D31\u0D4D \u0D1C\u0D40\u0D35\u0D3F\u0D24\u0D1A\u0D15\u0D4D\u0D30\u0D02.",
        lessons: [
          {
            slug: "log-analysis",
            titleEn: "Log analysis fundamentals",
            titleMl: "\u0D32\u0D4B\u0D17\u0D4D \u0D35\u0D3F\u0D36\u0D15\u0D32\u0D28\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D02",
            objectivesEn: "- Parse common log formats\n- Build simple detection queries\n- Separate signal from noise",
            objectivesMl: "- \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D32\u0D4B\u0D17\u0D4D \u0D2B\u0D4B\u0D7C\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D2A\u0D3E\u0D34\u0D4D\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\n- \u0D32\u0D33\u0D3F\u0D24\u0D2E\u0D3E\u0D2F \u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D15\u0D4D\u0D37\u0D7B \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D15\u0D7E \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D38\u0D3F\u0D17\u0D4D\u0D28\u0D32\u0D41\u0D02 \u0D36\u0D2C\u0D4D\u0D26\u0D35\u0D41\u0D02 \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Formats you will meet

- **Auth log**: \`Jan 10 10:02:11 host sshd[2211]: Failed password for invalid user admin from 203.0.113.9 port 51422 ssh2\`
- **Web server (combined)**: \`203.0.113.9 - - [10/Jan/2026:10:02:11 +0000] "GET /admin HTTP/1.1" 404 512\`
- **JSON application log**: structured fields such as \`{"level":"warn","event":"login_failed","user":"a@b.c","ip":"..."}\`

## Detections worth writing

1. Many failed logins from one IP in a short window (brute force).
2. Successful login after many failures (possible success).
3. A single account logging in from two countries within minutes (impossible travel).
4. Spikes in 404/403 responses (directory discovery).
5. New listening port or new admin account creation.
6. Outbound traffic to a newly registered domain.

## Method

Start from the alert, pivot on an identifier (IP, user, request ID), build a timeline, and record what you ruled out. Use the Log Investigation lab in this app to practise parsing and scoring a synthetic incident.

## Noise control

Tune thresholds with real baselines. A rule that fires 500 times a day will be ignored \u2014 which is exactly what an attacker wants.`,
            contentMl: `## \u0D15\u0D3E\u0D23\u0D41\u0D28\u0D4D\u0D28 \u0D2B\u0D4B\u0D7C\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E

- **Auth \u0D32\u0D4B\u0D17\u0D4D**: \`Failed password for invalid user admin from 203.0.113.9\`
- **\u0D35\u0D46\u0D2C\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D7C**: \`"GET /admin HTTP/1.1" 404 512\`
- **JSON \u0D06\u0D2A\u0D4D\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D32\u0D4B\u0D17\u0D4D**: \`{"level":"warn","event":"login_failed"}\`

## \u0D0E\u0D34\u0D41\u0D24\u0D47\u0D23\u0D4D\u0D1F \u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D15\u0D4D\u0D37\u0D28\u0D41\u0D15\u0D7E

1. \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D38\u0D2E\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D12\u0D30\u0D41 IP-\u0D2F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D27\u0D3E\u0D30\u0D3E\u0D33\u0D02 \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F \u0D32\u0D4B\u0D17\u0D3F\u0D28\u0D41\u0D15\u0D7E.
2. \u0D27\u0D3E\u0D30\u0D3E\u0D33\u0D02 \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D36\u0D47\u0D37\u0D02 \u0D35\u0D3F\u0D1C\u0D2F\u0D15\u0D30\u0D2E\u0D3E\u0D2F \u0D32\u0D4B\u0D17\u0D3F\u0D7B.
3. \u0D2E\u0D3F\u0D28\u0D3F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D30\u0D23\u0D4D\u0D1F\u0D4D \u0D30\u0D3E\u0D1C\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D12\u0D30\u0D47 \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D.
4. 404/403 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D32\u0D46 \u0D35\u0D7C\u0D26\u0D4D\u0D27\u0D28\u0D35\u0D4D.
5. \u0D2A\u0D41\u0D24\u0D3F\u0D2F \u0D32\u0D3F\u0D38\u0D23\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D41\u0D24\u0D3F\u0D2F \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D.
6. \u0D2A\u0D41\u0D24\u0D3F\u0D2F\u0D24\u0D3E\u0D2F\u0D3F \u0D30\u0D1C\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33 \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2C\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D1F\u0D4D\u0D30\u0D3E\u0D2B\u0D3F\u0D15\u0D4D.

## \u0D30\u0D40\u0D24\u0D3F

\u0D05\u0D32\u0D47\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D3F \u0D10\u0D21\u0D28\u0D4D\u0D31\u0D3F\u0D2B\u0D2F\u0D31\u0D3F\u0D7D (IP, \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D4D, \u0D31\u0D3F\u0D15\u0D4D\u0D35\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D ID) \u0D2A\u0D3F\u0D35\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D2F\u0D24\u0D4D \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15.`,
            exerciseEn: "Use the Log Investigation lab: identify the attacker IP, the successful login time and one indicator of lateral movement.",
            exerciseMl: "\u0D32\u0D4B\u0D17\u0D4D \u0D07\u0D7B\u0D35\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D17\u0D47\u0D37\u0D7B \u0D32\u0D3E\u0D2C\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D28\u0D4D\u0D31\u0D46 IP, \u0D35\u0D3F\u0D1C\u0D2F\u0D15\u0D30\u0D2E\u0D3E\u0D2F \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D38\u0D2E\u0D2F\u0D02, \u0D32\u0D3E\u0D31\u0D4D\u0D31\u0D31\u0D7D \u0D2E\u0D42\u0D35\u0D4D\u200C\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D12\u0D30\u0D41 \u0D38\u0D42\u0D1A\u0D28 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15.",
            revisionEn: "- Parse, pivot, build a timeline\n- Detect failure spikes and impossible travel\n- Tune rules to keep signal meaningful",
            revisionMl: "- \u0D2A\u0D3E\u0D34\u0D4D\u0D38\u0D4D, \u0D2A\u0D3F\u0D35\u0D31\u0D4D\u0D31\u0D4D, \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B\n- \u0D2A\u0D30\u0D3E\u0D1C\u0D2F \u0D35\u0D7C\u0D26\u0D4D\u0D27\u0D28\u0D35\u0D41\u0D02 \u0D05\u0D38\u0D3E\u0D27\u0D4D\u0D2F \u0D2F\u0D3E\u0D24\u0D4D\u0D30\u0D2F\u0D41\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15\n- \u0D38\u0D3F\u0D17\u0D4D\u0D28\u0D7D \u0D28\u0D3F\u0D32\u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D3E\u0D7B \u0D31\u0D42\u0D33\u0D41\u0D15\u0D7E \u0D1F\u0D4D\u0D2F\u0D42\u0D7A \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15",
            minutes: 17
          },
          {
            slug: "incident-response",
            titleEn: "Incident response lifecycle",
            titleMl: "\u0D07\u0D7B\u0D38\u0D3F\u0D21\u0D28\u0D4D\u0D31\u0D4D \u0D31\u0D46\u0D38\u0D4D\u0D2A\u0D4B\u0D7A\u0D38\u0D4D \u0D1C\u0D40\u0D35\u0D3F\u0D24\u0D1A\u0D15\u0D4D\u0D30\u0D02",
            objectivesEn: "- Apply prepare, identify, contain, eradicate, recover, learn\n- Preserve evidence correctly\n- Communicate during an incident",
            objectivesMl: "- \u0D24\u0D2F\u0D4D\u0D2F\u0D3E\u0D31\u0D46\u0D1F\u0D41\u0D2A\u0D4D\u0D2A\u0D4D, \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D7D, \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D02, \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D02, \u0D2A\u0D41\u0D28\u0D03\u0D38\u0D4D\u0D25\u0D3E\u0D2A\u0D28\u0D02, \u0D2A\u0D20\u0D28\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D2A\u0D4D\u0D30\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D41\u0D15\u0D7E \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F\u0D3F \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D07\u0D7B\u0D38\u0D3F\u0D21\u0D28\u0D4D\u0D31\u0D3F\u0D28\u0D3F\u0D1F\u0D2F\u0D3F\u0D7D \u0D06\u0D36\u0D2F\u0D35\u0D3F\u0D28\u0D3F\u0D2E\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15",
            contentEn: `## Six phases

1. **Prepare** \u2014 contacts, playbooks, backups, logging, access to systems.
2. **Identify** \u2014 confirm the incident, scope it, assign a lead and severity.
3. **Contain** \u2014 isolate affected hosts, disable compromised accounts, block indicators. Prefer network isolation over shutdown so memory evidence survives.
4. **Eradicate** \u2014 remove malware, close the entry vector, patch.
5. **Recover** \u2014 restore from verified backups, monitor closely for reinfection.
6. **Learn** \u2014 timeline, root cause, control gaps, and concrete actions with owners.

## Evidence handling

Capture memory and disk images before rebuilding, record hashes, keep a chain-of-custody log, and work on copies. Do not delete logs.

## Communication

One incident lead, one communication channel, regular updates with facts only. Do not speculate about attribution in public. Notify regulators and customers according to legal requirements and timelines.

## Common failure

Rebuilding the server without finding the entry point. If the attacker used a stolen credential, the rebuild is compromised again within hours. Always ask "how did they get in?" before "how do we clean up?".`,
            contentMl: `## \u0D06\u0D31\u0D4D \u0D18\u0D1F\u0D4D\u0D1F\u0D19\u0D4D\u0D19\u0D7E

1. **\u0D24\u0D2F\u0D4D\u0D2F\u0D3E\u0D31\u0D46\u0D1F\u0D41\u0D2A\u0D4D\u0D2A\u0D4D** \u2014 \u0D15\u0D4B\u0D7A\u0D1F\u0D3E\u0D15\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E, \u0D2A\u0D4D\u0D32\u0D47\u0D2C\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D7E, \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D7E, \u0D32\u0D4B\u0D17\u0D3F\u0D02\u0D17\u0D4D.
2. **\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D7D** \u2014 \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, \u0D32\u0D40\u0D21\u0D3F\u0D28\u0D46\u0D2F\u0D41\u0D02 \u0D24\u0D40\u0D35\u0D4D\u0D30\u0D24\u0D2F\u0D41\u0D02 \u0D28\u0D3F\u0D36\u0D4D\u0D1A\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
3. **\u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D02** \u2014 \u0D2C\u0D3E\u0D27\u0D3F\u0D24 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D21\u0D3F\u0D38\u0D47\u0D2C\u0D3F\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15. \u0D2E\u0D46\u0D2E\u0D4D\u0D2E\u0D31\u0D3F \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D28\u0D3F\u0D32\u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D3E\u0D7B \u0D37\u0D1F\u0D4D\u0D1F\u0D4D\u0D21\u0D57\u0D23\u0D3F\u0D28\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D10\u0D38\u0D4A\u0D32\u0D47\u0D37\u0D7B.
4. **\u0D28\u0D40\u0D15\u0D4D\u0D15\u0D02** \u2014 \u0D2E\u0D3E\u0D7D\u0D35\u0D46\u0D2F\u0D7C \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D2A\u0D4D\u0D30\u0D35\u0D47\u0D36\u0D28 \u0D35\u0D34\u0D3F \u0D05\u0D1F\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.
5. **\u0D2A\u0D41\u0D28\u0D03\u0D38\u0D4D\u0D25\u0D3E\u0D2A\u0D28\u0D02** \u2014 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D1A\u0D4D\u0D1A \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D31\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C, \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D2C\u0D3E\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41\u0D23\u0D4D\u0D1F\u0D4B \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D28\u0D3F\u0D30\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
6. **\u0D2A\u0D20\u0D28\u0D02** \u2014 \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B, \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D15\u0D4B\u0D38\u0D4D, \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23 \u0D35\u0D3F\u0D1F\u0D35\u0D41\u0D15\u0D7E, \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D35\u0D3E\u0D26\u0D3F\u0D24\u0D4D\u0D35\u0D24\u0D4D\u0D24\u0D4B\u0D1F\u0D46\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D19\u0D4D\u0D19\u0D7E.

## \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D15\u0D48\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D02

\u0D31\u0D40\u0D2C\u0D3F\u0D7D\u0D21\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D2E\u0D46\u0D2E\u0D4D\u0D2E\u0D31\u0D3F\u0D2F\u0D41\u0D02 \u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D4D \u0D07\u0D2E\u0D47\u0D1C\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D0E\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D39\u0D3E\u0D37\u0D41\u0D15\u0D7E \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15, \u0D1A\u0D46\u0D2F\u0D3F\u0D7B-\u0D13\u0D2B\u0D4D-\u0D15\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D21\u0D3F \u0D32\u0D4B\u0D17\u0D4D \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D2A\u0D15\u0D7C\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D.

## \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D02

\u0D2A\u0D4D\u0D30\u0D35\u0D47\u0D36\u0D28 \u0D35\u0D34\u0D3F \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3E\u0D24\u0D46 \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D31\u0D40\u0D2C\u0D3F\u0D7D\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D. \u0D2E\u0D4B\u0D37\u0D4D\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D7D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D23\u0D4D\u0D1F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D42\u0D31\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D2C\u0D3E\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02.`,
            exerciseEn: 'Write a one-page incident playbook for "suspicious admin login": who is called, how you contain, what evidence you capture, and how you decide to recover.',
            exerciseMl: '"\u0D38\u0D02\u0D36\u0D2F\u0D3E\u0D38\u0D4D\u0D2A\u0D26 \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B \u0D32\u0D4B\u0D17\u0D3F\u0D7B" \u0D0E\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D12\u0D30\u0D41 \u0D2A\u0D47\u0D1C\u0D4D \u0D2A\u0D4D\u0D32\u0D47\u0D2C\u0D41\u0D15\u0D4D\u0D15\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15: \u0D06\u0D30\u0D46 \u0D35\u0D3F\u0D33\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02, \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02, \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D36\u0D47\u0D16\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02, \u0D2A\u0D41\u0D28\u0D03\u0D38\u0D4D\u0D25\u0D3E\u0D2A\u0D28\u0D02 \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D24\u0D40\u0D30\u0D41\u0D2E\u0D3E\u0D28\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02.',
            revisionEn: "- Prepare, identify, contain, eradicate, recover, learn\n- Preserve evidence; isolate rather than shut down\n- Find the entry vector before rebuilding",
            revisionMl: "- \u0D24\u0D2F\u0D4D\u0D2F\u0D3E\u0D31\u0D46\u0D1F\u0D41\u0D2A\u0D4D\u0D2A\u0D4D, \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D7D, \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D02, \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D02, \u0D2A\u0D41\u0D28\u0D03\u0D38\u0D4D\u0D25\u0D3E\u0D2A\u0D28\u0D02, \u0D2A\u0D20\u0D28\u0D02\n- \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15; \u0D37\u0D1F\u0D4D\u0D1F\u0D4D\u0D21\u0D57\u0D23\u0D3F\u0D28\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D10\u0D38\u0D4A\u0D32\u0D47\u0D37\u0D7B\n- \u0D31\u0D40\u0D2C\u0D3F\u0D7D\u0D21\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D47\u0D36\u0D28 \u0D35\u0D34\u0D3F \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15",
            minutes: 18
          }
        ]
      },
      {
        titleEn: "Hardening",
        titleMl: "\u0D39\u0D3E\u0D7C\u0D21\u0D28\u0D3F\u0D02\u0D17\u0D4D",
        summaryEn: "Baselines and measurable security.",
        summaryMl: "\u0D2C\u0D47\u0D38\u0D4D\u200C\u0D32\u0D48\u0D28\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D05\u0D33\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D2F\u0D41\u0D02.",
        lessons: [
          {
            slug: "hardening-baseline",
            titleEn: "A hardening baseline for a Linux server",
            titleMl: "Linux \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D39\u0D3E\u0D7C\u0D21\u0D28\u0D3F\u0D02\u0D17\u0D4D \u0D2C\u0D47\u0D38\u0D4D\u200C\u0D32\u0D48\u0D7B",
            objectivesEn: "- Apply a repeatable server baseline\n- Remove unnecessary services\n- Verify changes instead of assuming them",
            objectivesMl: "- \u0D06\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D2C\u0D47\u0D38\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D2A\u0D4D\u0D30\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D05\u0D28\u0D3E\u0D35\u0D36\u0D4D\u0D2F \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D7E \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D41\u0D15\n- \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D7E \u0D0A\u0D39\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D46 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
            contentEn: `## Baseline checklist

1. **Minimal install** \u2014 remove unused packages and services. Every service is an attack surface.
2. **Updates** \u2014 unattended security updates enabled; kernel and runtime patched.
3. **SSH** \u2014 key-only authentication, no root login, non-default port optional (not a real control), fail2ban or equivalent rate limiting.
4. **Accounts** \u2014 no shared accounts, sudo with individual users, disable dormant accounts, strong password policy plus MFA where possible.
5. **Firewall** \u2014 default deny inbound, allow only required ports, restrict admin ports to a VPN or allow-list.
6. **Services** \u2014 bind databases and internal APIs to localhost/private network; disable directory listing.
7. **TLS** \u2014 valid certificate, TLS 1.2+, HSTS, modern ciphers.
8. **Logging** \u2014 auth and web logs shipped off-box, retention defined, alerts on failures.
9. **Backups** \u2014 encrypted, tested restore, one offline copy.
10. **Monitoring** \u2014 uptime, disk, CPU, new listening ports, file integrity for critical paths.

## Verify, do not assume

After each change, verify with a command: \`ss -tlnp\`, \`sudo sshd -T\`, \`curl -sI\`, \`systemctl status\`. Document the before/after. An unverified hardening step is a guess.

## Measure

Track: patch latency, percentage of hosts with MFA, open ports per host, backup restore success, mean time to detect. Numbers expose drift; opinions hide it.`,
            contentMl: `## \u0D2C\u0D47\u0D38\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D1A\u0D46\u0D15\u0D4D\u0D15\u0D4D\u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D

1. **\u0D2E\u0D3F\u0D28\u0D3F\u0D2E\u0D7D \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E** \u2014 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D41\u0D15.
2. **\u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E** \u2014 \u0D13\u0D1F\u0D4D\u0D1F\u0D4B\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D15\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E.
3. **SSH** \u2014 \u0D15\u0D40 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02, \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D35\u0D47\u0D23\u0D4D\u0D1F, \u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D2E\u0D3F\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D.
4. **\u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E** \u2014 \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D35\u0D47\u0D23\u0D4D\u0D1F, \u0D13\u0D30\u0D4B\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 sudo, \u0D28\u0D3F\u0D7C\u0D1C\u0D4D\u0D1C\u0D40\u0D35 \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D21\u0D3F\u0D38\u0D47\u0D2C\u0D3F\u0D7E.
5. **\u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E** \u2014 \u0D21\u0D3F\u0D2B\u0D4B\u0D7E\u0D1F\u0D4D\u0D1F\u0D4D \u0D21\u0D3F\u0D28\u0D48, \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02, \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E VPN/\u0D05\u0D32\u0D35\u0D7B\u0D38\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D.
6. **\u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D7E** \u2014 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D41\u0D15\u0D7E \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D\u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D/\u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D7D.
7. **TLS** \u2014 \u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D2F \u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D, TLS 1.2+, HSTS.
8. **\u0D32\u0D4B\u0D17\u0D3F\u0D02\u0D17\u0D4D** \u2014 \u0D13\u0D2B\u0D4D-\u0D2C\u0D4B\u0D15\u0D4D\u0D38\u0D4D \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E, \u0D31\u0D3F\u0D1F\u0D4D\u0D1F\u0D7B\u0D37\u0D7B, \u0D05\u0D32\u0D47\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E.
9. **\u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D** \u2014 \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D24\u0D4D, \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D31\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D7C, \u0D12\u0D30\u0D41 \u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D2A\u0D15\u0D7C\u0D2A\u0D4D\u0D2A\u0D4D.
10. **\u0D2E\u0D4B\u0D23\u0D3F\u0D31\u0D4D\u0D31\u0D31\u0D3F\u0D02\u0D17\u0D4D** \u2014 \u0D05\u0D2A\u0D4D\u0D1F\u0D48\u0D02, \u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D4D, CPU, \u0D2A\u0D41\u0D24\u0D3F\u0D2F \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E, \u0D2B\u0D2F\u0D7D \u0D07\u0D28\u0D4D\u0D31\u0D17\u0D4D\u0D30\u0D3F\u0D31\u0D4D\u0D31\u0D3F.

## \u0D0A\u0D39\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D, \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15

\u0D13\u0D30\u0D4B \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D41\u0D02 \u0D36\u0D47\u0D37\u0D02 \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: \`ss -tlnp\`, \`sudo sshd -T\`, \`curl -sI\`, \`systemctl status\`. \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D41\u0D02 \u0D36\u0D47\u0D37\u0D35\u0D41\u0D02 \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15.`,
            exerciseEn: "Pick one server or VM you own and complete five baseline items. Record the verification command and output for each.",
            exerciseMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D12\u0D30\u0D41 \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D VM \u0D24\u0D3F\u0D30\u0D1E\u0D4D\u0D1E\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D4D \u0D05\u0D1E\u0D4D\u0D1A\u0D4D \u0D2C\u0D47\u0D38\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D42\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D13\u0D30\u0D4B\u0D28\u0D4D\u0D28\u0D3F\u0D28\u0D41\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D41\u0D02 \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D41\u0D02 \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15.",
            revisionEn: "- Minimal services, patched, key-only SSH\n- Default-deny firewall; private databases\n- Verify each step and measure drift",
            revisionMl: "- \u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D41\u0D15\u0D7E, \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D24\u0D4D, \u0D15\u0D40-\u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 SSH\n- \u0D21\u0D3F\u0D2B\u0D4B\u0D7E\u0D1F\u0D4D\u0D1F\u0D4D-\u0D21\u0D3F\u0D28\u0D48 \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E; \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D41\u0D15\u0D7E\n- \u0D13\u0D30\u0D4B \u0D18\u0D1F\u0D4D\u0D1F\u0D35\u0D41\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D05\u0D33\u0D15\u0D4D\u0D15\u0D41\u0D15",
            minutes: 18
          }
        ]
      }
    ],
    quiz: {
      titleEn: "Defensive operations assessment",
      titleMl: "\u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28 \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D28\u0D3F\u0D7C\u0D23\u0D4D\u0D23\u0D2F\u0D02",
      passScore: 70,
      questions: [
        {
          promptEn: "Which is the best containment action for a possibly compromised server?",
          promptMl: "\u0D2C\u0D3E\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D28\u0D4D \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D28\u0D32\u0D4D\u0D32 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23 \u0D28\u0D1F\u0D2A\u0D1F\u0D3F?",
          optionsEn: ["Immediately wipe the disk", "Isolate it on the network and capture evidence", "Ignore it", "Post the logs publicly"],
          optionsMl: ["\u0D09\u0D1F\u0D7B \u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D4D \u0D2E\u0D3E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D7D \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D36\u0D47\u0D16\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D05\u0D35\u0D17\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D2A\u0D4A\u0D24\u0D41\u0D35\u0D3E\u0D2F\u0D3F \u0D2A\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15"],
          correctIndex: 1,
          explanationEn: "Isolation stops spread while preserving memory and disk evidence.",
          explanationMl: "\u0D10\u0D38\u0D4A\u0D32\u0D47\u0D37\u0D7B \u0D35\u0D4D\u0D2F\u0D3E\u0D2A\u0D28\u0D02 \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
        },
        {
          promptEn: "What should you do before rebuilding a compromised host?",
          promptMl: "\u0D2C\u0D3E\u0D27\u0D3F\u0D24 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D31\u0D40\u0D2C\u0D3F\u0D7D\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D23\u0D02?",
          optionsEn: ["Delete logs", "Find the entry vector and preserve evidence", "Disable backups", "Change nothing"],
          optionsMl: ["\u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D2A\u0D4D\u0D30\u0D35\u0D47\u0D36\u0D28 \u0D35\u0D34\u0D3F \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D7E \u0D21\u0D3F\u0D38\u0D47\u0D2C\u0D3F\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15", "\u0D12\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D30\u0D41\u0D24\u0D4D"],
          correctIndex: 1,
          explanationEn: "Otherwise the same entry point recompromises the rebuilt host.",
          explanationMl: "\u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D05\u0D24\u0D47 \u0D35\u0D34\u0D3F \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D2C\u0D3E\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02."
        },
        {
          promptEn: "Which metric best shows patch discipline?",
          promptMl: "\u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D05\u0D1A\u0D4D\u0D1A\u0D1F\u0D15\u0D4D\u0D15\u0D02 \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D2E\u0D46\u0D1F\u0D4D\u0D30\u0D3F\u0D15\u0D4D?",
          optionsEn: ["Number of employees", "Median days from advisory to patch", "Website visits", "Number of firewalls"],
          optionsMl: ["\u0D1C\u0D40\u0D35\u0D28\u0D15\u0D4D\u0D15\u0D3E\u0D30\u0D41\u0D1F\u0D46 \u0D0E\u0D23\u0D4D\u0D23\u0D02", "\u0D05\u0D21\u0D4D\u0D35\u0D48\u0D38\u0D31\u0D3F \u0D2E\u0D41\u0D24\u0D7D \u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D35\u0D30\u0D46 \u0D36\u0D30\u0D3E\u0D36\u0D30\u0D3F \u0D26\u0D3F\u0D35\u0D38\u0D19\u0D4D\u0D19\u0D7E", "\u0D35\u0D46\u0D2C\u0D4D\u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D \u0D38\u0D28\u0D4D\u0D26\u0D7C\u0D36\u0D28\u0D19\u0D4D\u0D19\u0D7E", "\u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D33\u0D41\u0D15\u0D33\u0D41\u0D1F\u0D46 \u0D0E\u0D23\u0D4D\u0D23\u0D02"],
          correctIndex: 1,
          explanationEn: "Patch latency is measurable and directly tied to exposure.",
          explanationMl: "\u0D2A\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D32\u0D3E\u0D31\u0D4D\u0D31\u0D7B\u0D38\u0D3F \u0D05\u0D33\u0D15\u0D4D\u0D15\u0D3E\u0D02, \u0D0E\u0D15\u0D4D\u0D38\u0D4D\u0D2A\u0D4B\u0D37\u0D31\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D28\u0D47\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D4D \u0D2C\u0D28\u0D4D\u0D27\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D24\u0D3E\u0D23\u0D4D."
        }
      ]
    }
  }
];

// server/seed.ts
var DEFAULT_SETTINGS = [
  ["ai_provider", AI_PROVIDER_DEFAULT],
  ["ai_model", AI_MODEL_DEFAULT],
  ["ai_daily_limit", String(AI_DAILY_LIMIT_DEFAULT)],
  ["ai_temperature", "0.6"],
  ["languages", "ml,en"],
  ["default_language", "both"],
  ["registration_open", "1"],
  ["email_verification_required", "0"],
  ["maintenance_mode", "0"],
  ["announcement", ""]
];
async function seedCurriculum(report) {
  const existing = await scalar(`SELECT COUNT(*) AS c FROM courses`);
  if (existing > 0) return;
  for (const course of CURRICULUM) {
    const courseId = uid();
    await run(
      `INSERT INTO courses (id, slug, level, title_en, title_ml, summary_en, summary_ml, icon, order_index, published, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        courseId,
        course.slug,
        course.level,
        course.titleEn,
        course.titleMl,
        course.summaryEn,
        course.summaryMl,
        course.icon,
        course.orderIndex,
        nowIso()
      ]
    );
    report.courses += 1;
    let lessonIndex = 0;
    for (const [moduleIndex, mod] of course.modules.entries()) {
      const moduleId = uid();
      await run(
        `INSERT INTO modules (id, course_id, title_en, title_ml, summary_en, summary_ml, order_index)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [moduleId, courseId, mod.titleEn, mod.titleMl, mod.summaryEn, mod.summaryMl, moduleIndex + 1]
      );
      report.modules += 1;
      for (const lesson of mod.lessons) {
        lessonIndex += 1;
        await run(
          `INSERT INTO lessons (id, course_id, module_id, slug, title_en, title_ml, content_en, content_ml,
             objectives_en, objectives_ml, exercise_en, exercise_ml, revision_en, revision_ml, minutes, order_index, published, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [
            uid(),
            courseId,
            moduleId,
            lesson.slug,
            lesson.titleEn,
            lesson.titleMl,
            lesson.contentEn,
            lesson.contentMl,
            lesson.objectivesEn,
            lesson.objectivesMl,
            lesson.exerciseEn,
            lesson.exerciseMl,
            lesson.revisionEn,
            lesson.revisionMl,
            lesson.minutes,
            lessonIndex,
            nowIso()
          ]
        );
        report.lessons += 1;
      }
    }
    const quizId = uid();
    await run(
      `INSERT INTO quizzes (id, course_id, module_id, lesson_id, kind, title_en, title_ml, pass_score)
       VALUES (?, ?, NULL, NULL, 'final', ?, ?, ?)`,
      [quizId, courseId, course.quiz.titleEn, course.quiz.titleMl, course.quiz.passScore]
    );
    report.quizzes += 1;
    for (const [index, question] of course.quiz.questions.entries()) {
      await run(
        `INSERT INTO questions (id, quiz_id, prompt_en, prompt_ml, options_en, options_ml, correct_index,
           explanation_en, explanation_ml, order_index)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uid(),
          quizId,
          question.promptEn,
          question.promptMl,
          JSON.stringify(question.optionsEn),
          JSON.stringify(question.optionsMl),
          question.correctIndex,
          question.explanationEn,
          question.explanationMl,
          index + 1
        ]
      );
      report.questions += 1;
    }
  }
}
async function seedChallenges(report) {
  const existing = await scalar(`SELECT COUNT(*) AS c FROM ctf_challenges`);
  if (existing > 0) return;
  for (const [index, challenge] of CTF_CHALLENGES.entries()) {
    await run(
      `INSERT INTO ctf_challenges (id, slug, title_en, title_ml, category, difficulty, points, prompt_en, prompt_ml,
         artifact, flag_hash, hints, solution_en, solution_ml, order_index, published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        uid(),
        challenge.slug,
        challenge.titleEn,
        challenge.titleMl,
        challenge.category,
        challenge.difficulty,
        challenge.points,
        challenge.promptEn,
        challenge.promptMl,
        challenge.artifact,
        ctfFlagHash(challenge.flag),
        JSON.stringify(challenge.hints),
        challenge.solutionEn,
        challenge.solutionMl,
        index + 1
      ]
    );
    report.challenges += 1;
  }
}
async function seedSettings(report) {
  for (const [key, value] of DEFAULT_SETTINGS) {
    const existing = await one(`SELECT key FROM app_settings WHERE key = ?`, [key]);
    if (existing) continue;
    await run(`INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`, [key, value, nowIso()]);
    report.settings += 1;
  }
}
async function promoteOwner(report) {
  if (!OWNER_EMAIL) return;
  const user = await one(`SELECT id, role FROM users WHERE email = ?`, [OWNER_EMAIL]);
  if (!user) return;
  if (user.role === "owner") return;
  await run(`UPDATE users SET role = 'owner', updated_at = ? WHERE id = ?`, [nowIso(), user.id]);
  report.ownerPromoted = true;
}
async function seedDatabase() {
  const report = {
    courses: 0,
    modules: 0,
    lessons: 0,
    quizzes: 0,
    questions: 0,
    challenges: 0,
    settings: 0,
    ownerPromoted: false
  };
  await seedCurriculum(report);
  await seedChallenges(report);
  await seedSettings(report);
  await promoteOwner(report);
  return report;
}
async function backfillUserRows(userId) {
  const users = await all(
    `SELECT u.id FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE p.user_id IS NULL${userId ? " AND u.id = ?" : ""}`,
    userId ? [userId] : []
  );
  for (const user of users) {
    await run(
      `INSERT INTO profiles (user_id, bio, skill_level, goal, country, created_at, updated_at)
       VALUES (?, '', 'beginner', '', '', ?, ?)`,
      [user.id, nowIso(), nowIso()]
    );
    await run(
      `INSERT INTO user_settings (user_id, theme, language, notifications, ai_style, memory_enabled, save_history, updated_at)
       VALUES (?, 'dark', 'both', 1, 'balanced', 1, 1, ?)`,
      [user.id, nowIso()]
    );
  }
  return users.length;
}

// server/schema.ts
var ID = "TEXT PRIMARY KEY";
var TS = "TEXT NOT NULL";
var MIGRATIONS = [
  {
    id: "001_core_identity",
    statements: [
      `CREATE TABLE IF NOT EXISTS users (
        id ${ID},
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'user',
        status TEXT NOT NULL DEFAULT 'active',
        email_verified INTEGER NOT NULL DEFAULT 0,
        created_at ${TS},
        updated_at ${TS},
        last_login_at TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS profiles (
        user_id ${ID},
        bio TEXT NOT NULL DEFAULT '',
        skill_level TEXT NOT NULL DEFAULT 'beginner',
        goal TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT '',
        created_at ${TS},
        updated_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS user_settings (
        user_id ${ID},
        theme TEXT NOT NULL DEFAULT 'dark',
        language TEXT NOT NULL DEFAULT 'both',
        notifications INTEGER NOT NULL DEFAULT 1,
        ai_style TEXT NOT NULL DEFAULT 'balanced',
        memory_enabled INTEGER NOT NULL DEFAULT 1,
        save_history INTEGER NOT NULL DEFAULT 1,
        updated_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS user_memory (
        id ${ID},
        user_id TEXT NOT NULL,
        fact TEXT NOT NULL,
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        id ${ID},
        user_id TEXT NOT NULL,
        csrf_token TEXT NOT NULL,
        ip TEXT NOT NULL DEFAULT '',
        user_agent TEXT NOT NULL DEFAULT '',
        created_at ${TS},
        expires_at ${TS},
        revoked_at TEXT
      )`,
      `CREATE TABLE IF NOT EXISTS auth_tokens (
        id ${ID},
        user_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at ${TS},
        used_at TEXT,
        created_at ${TS}
      )`,
      `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id)`,
      `CREATE INDEX IF NOT EXISTS idx_auth_tokens_user ON auth_tokens (user_id, kind)`,
      `CREATE INDEX IF NOT EXISTS idx_memory_user ON user_memory (user_id)`
    ]
  },
  {
    id: "002_conversations",
    statements: [
      `CREATE TABLE IF NOT EXISTS conversations (
        id ${ID},
        user_id TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT 'New chat',
        mode TEXT NOT NULL DEFAULT 'assistant',
        model TEXT NOT NULL DEFAULT '',
        pinned INTEGER NOT NULL DEFAULT 0,
        archived INTEGER NOT NULL DEFAULT 0,
        created_at ${TS},
        updated_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS messages (
        id ${ID},
        conversation_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        attachments TEXT NOT NULL DEFAULT '[]',
        model TEXT NOT NULL DEFAULT '',
        tokens INTEGER NOT NULL DEFAULT 0,
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at ${TS}
      )`,
      `CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations (user_id, updated_at)`,
      `CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages (conversation_id, created_at)`
    ]
  },
  {
    id: "003_learning",
    statements: [
      `CREATE TABLE IF NOT EXISTS courses (
        id ${ID},
        slug TEXT NOT NULL UNIQUE,
        level TEXT NOT NULL DEFAULT 'beginner',
        title_en TEXT NOT NULL,
        title_ml TEXT NOT NULL,
        summary_en TEXT NOT NULL DEFAULT '',
        summary_ml TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT 'shield',
        order_index INTEGER NOT NULL DEFAULT 0,
        published INTEGER NOT NULL DEFAULT 1,
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS modules (
        id ${ID},
        course_id TEXT NOT NULL,
        title_en TEXT NOT NULL,
        title_ml TEXT NOT NULL,
        summary_en TEXT NOT NULL DEFAULT '',
        summary_ml TEXT NOT NULL DEFAULT '',
        order_index INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS lessons (
        id ${ID},
        course_id TEXT NOT NULL,
        module_id TEXT NOT NULL,
        slug TEXT NOT NULL,
        title_en TEXT NOT NULL,
        title_ml TEXT NOT NULL,
        content_en TEXT NOT NULL DEFAULT '',
        content_ml TEXT NOT NULL DEFAULT '',
        objectives_en TEXT NOT NULL DEFAULT '',
        objectives_ml TEXT NOT NULL DEFAULT '',
        exercise_en TEXT NOT NULL DEFAULT '',
        exercise_ml TEXT NOT NULL DEFAULT '',
        revision_en TEXT NOT NULL DEFAULT '',
        revision_ml TEXT NOT NULL DEFAULT '',
        minutes INTEGER NOT NULL DEFAULT 12,
        order_index INTEGER NOT NULL DEFAULT 0,
        published INTEGER NOT NULL DEFAULT 1,
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS quizzes (
        id ${ID},
        course_id TEXT NOT NULL,
        module_id TEXT,
        lesson_id TEXT,
        kind TEXT NOT NULL DEFAULT 'final',
        title_en TEXT NOT NULL,
        title_ml TEXT NOT NULL,
        pass_score INTEGER NOT NULL DEFAULT 70
      )`,
      `CREATE TABLE IF NOT EXISTS questions (
        id ${ID},
        quiz_id TEXT NOT NULL,
        prompt_en TEXT NOT NULL,
        prompt_ml TEXT NOT NULL,
        options_en TEXT NOT NULL,
        options_ml TEXT NOT NULL,
        correct_index INTEGER NOT NULL,
        explanation_en TEXT NOT NULL DEFAULT '',
        explanation_ml TEXT NOT NULL DEFAULT '',
        order_index INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS quiz_attempts (
        id ${ID},
        quiz_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        score INTEGER NOT NULL DEFAULT 0,
        total INTEGER NOT NULL DEFAULT 0,
        passed INTEGER NOT NULL DEFAULT 0,
        answers TEXT NOT NULL DEFAULT '[]',
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS learning_progress (
        id ${ID},
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        lesson_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'completed',
        completed_at TEXT,
        updated_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS certificates (
        id ${ID},
        user_id TEXT NOT NULL,
        course_id TEXT NOT NULL,
        code TEXT NOT NULL UNIQUE,
        score INTEGER NOT NULL DEFAULT 0,
        issued_at ${TS}
      )`,
      `CREATE INDEX IF NOT EXISTS idx_modules_course ON modules (course_id, order_index)`,
      `CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons (course_id, order_index)`,
      `CREATE INDEX IF NOT EXISTS idx_questions_quiz ON questions (quiz_id, order_index)`,
      `CREATE INDEX IF NOT EXISTS idx_progress_user ON learning_progress (user_id, course_id)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_progress_lesson ON learning_progress (user_id, lesson_id)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_certificate ON certificates (user_id, course_id)`,
      `CREATE INDEX IF NOT EXISTS idx_attempts_user ON quiz_attempts (user_id, course_id)`
    ]
  },
  {
    id: "004_practice",
    statements: [
      `CREATE TABLE IF NOT EXISTS ctf_challenges (
        id ${ID},
        slug TEXT NOT NULL UNIQUE,
        title_en TEXT NOT NULL,
        title_ml TEXT NOT NULL,
        category TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        points INTEGER NOT NULL DEFAULT 100,
        prompt_en TEXT NOT NULL,
        prompt_ml TEXT NOT NULL,
        artifact TEXT NOT NULL DEFAULT '',
        flag_hash TEXT NOT NULL,
        hints TEXT NOT NULL DEFAULT '[]',
        solution_en TEXT NOT NULL DEFAULT '',
        solution_ml TEXT NOT NULL DEFAULT '',
        order_index INTEGER NOT NULL DEFAULT 0,
        published INTEGER NOT NULL DEFAULT 1
      )`,
      `CREATE TABLE IF NOT EXISTS ctf_submissions (
        id ${ID},
        challenge_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        correct INTEGER NOT NULL DEFAULT 0,
        points INTEGER NOT NULL DEFAULT 0,
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS ctf_hint_unlocks (
        id ${ID},
        challenge_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        hint_index INTEGER NOT NULL,
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS lab_sessions (
        id ${ID},
        user_id TEXT NOT NULL,
        lab_key TEXT NOT NULL,
        state TEXT NOT NULL DEFAULT '{}',
        score INTEGER NOT NULL DEFAULT 0,
        completed INTEGER NOT NULL DEFAULT 0,
        created_at ${TS},
        updated_at ${TS}
      )`,
      `CREATE INDEX IF NOT EXISTS idx_ctf_subs_user ON ctf_submissions (user_id, challenge_id)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_ctf_hint ON ctf_hint_unlocks (user_id, challenge_id, hint_index)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_lab_user ON lab_sessions (user_id, lab_key)`
    ]
  },
  {
    id: "005_reviews_and_admin",
    statements: [
      `CREATE TABLE IF NOT EXISTS code_reviews (
        id ${ID},
        user_id TEXT NOT NULL,
        language TEXT NOT NULL,
        source_hash TEXT NOT NULL,
        excerpt TEXT NOT NULL DEFAULT '',
        findings_count INTEGER NOT NULL DEFAULT 0,
        highest_severity TEXT NOT NULL DEFAULT 'info',
        findings TEXT NOT NULL DEFAULT '[]',
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS audit_logs (
        id ${ID},
        actor_id TEXT,
        actor_email TEXT NOT NULL DEFAULT '',
        action TEXT NOT NULL,
        target_type TEXT NOT NULL DEFAULT '',
        target_id TEXT NOT NULL DEFAULT '',
        meta TEXT NOT NULL DEFAULT '{}',
        ip TEXT NOT NULL DEFAULT '',
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS api_usage (
        id ${ID},
        user_id TEXT,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'chat',
        prompt_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        latency_ms INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'ok',
        created_at ${TS}
      )`,
      `CREATE TABLE IF NOT EXISTS app_settings (
        key ${ID},
        value TEXT NOT NULL DEFAULT '',
        updated_at ${TS}
      )`,
      `CREATE INDEX IF NOT EXISTS idx_reviews_user ON code_reviews (user_id, created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_usage_user ON api_usage (user_id, created_at)`
    ]
  }
];
async function migrate() {
  await run(
    `CREATE TABLE IF NOT EXISTS _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`
  );
  const applied = [];
  const done = await all(`SELECT id FROM _migrations`);
  const doneIds = new Set(done.map((r) => r.id));
  for (const migration of MIGRATIONS) {
    if (doneIds.has(migration.id)) continue;
    for (const statement of migration.statements) {
      await run(statement);
    }
    await run(`INSERT INTO _migrations (id, applied_at) VALUES (?, ?)`, [
      migration.id,
      (/* @__PURE__ */ new Date()).toISOString()
    ]);
    applied.push(migration.id);
  }
  return applied;
}

// server/routes/account.ts
import { Router } from "express";
var accountRouter = Router();
var THEMES = ["dark", "light"];
var LANGUAGES = ["ml", "en", "both"];
var STYLES = ["balanced", "concise", "detailed", "beginner"];
async function ensureSettings(userId) {
  const row = await one(`SELECT * FROM user_settings WHERE user_id = ?`, [userId]);
  if (row) return row;
  await run(
    `INSERT INTO user_settings (user_id, theme, language, notifications, ai_style, memory_enabled, save_history, updated_at)
     VALUES (?, 'dark', 'both', 1, 'balanced', 1, 1, ?)`,
    [userId, nowIso()]
  );
  return await one(`SELECT * FROM user_settings WHERE user_id = ?`, [userId]);
}
accountRouter.get("/account/settings", requireAuth, async (req, res, next) => {
  try {
    const row = await ensureSettings(req.user.id);
    res.json({
      settings: {
        theme: oneOf(row.theme, THEMES, "dark"),
        language: oneOf(row.language, LANGUAGES, "both"),
        notifications: Number(row.notifications) === 1,
        aiStyle: oneOf(row.ai_style, STYLES, "balanced"),
        memoryEnabled: Number(row.memory_enabled) === 1,
        saveHistory: Number(row.save_history) === 1
      }
    });
  } catch (error) {
    next(error);
  }
});
accountRouter.put("/account/settings", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const row = await ensureSettings(req.user.id);
    const body = req.body ?? {};
    const theme = body.theme === void 0 ? oneOf(row.theme, THEMES, "dark") : oneOf(body.theme, THEMES, "dark");
    const language = body.language === void 0 ? oneOf(row.language, LANGUAGES, "both") : oneOf(body.language, LANGUAGES, "both");
    const aiStyle = body.aiStyle === void 0 ? oneOf(row.ai_style, STYLES, "balanced") : oneOf(body.aiStyle, STYLES, "balanced");
    const notifications = body.notifications === void 0 ? Number(row.notifications) : toBoolInt(body.notifications);
    const memoryEnabled = body.memoryEnabled === void 0 ? Number(row.memory_enabled) : toBoolInt(body.memoryEnabled);
    const saveHistory = body.saveHistory === void 0 ? Number(row.save_history) : toBoolInt(body.saveHistory);
    await run(
      `UPDATE user_settings SET theme = ?, language = ?, notifications = ?, ai_style = ?, memory_enabled = ?, save_history = ?, updated_at = ?
       WHERE user_id = ?`,
      [theme, language, notifications, aiStyle, memoryEnabled, saveHistory, nowIso(), req.user.id]
    );
    res.json({
      settings: {
        theme,
        language,
        notifications: notifications === 1,
        aiStyle,
        memoryEnabled: memoryEnabled === 1,
        saveHistory: saveHistory === 1
      }
    });
  } catch (error) {
    next(error);
  }
});
accountRouter.put("/account/profile", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const name = str(req.body?.name, 80).trim();
    if (name.length < 2) {
      throw badRequest("name_required", "Enter a display name (2+ characters).", "\u0D2A\u0D4D\u0D30\u0D26\u0D7C\u0D36\u0D28 \u0D28\u0D3E\u0D2E\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D15 (2+ \u0D05\u0D15\u0D4D\u0D37\u0D30\u0D19\u0D4D\u0D19\u0D7E).");
    }
    const bio = str(req.body?.bio, 500);
    const skillLevel = oneOf(req.body?.skillLevel, ["absolute-beginner", "beginner", "intermediate", "advanced", "professional"], "beginner");
    const goal = str(req.body?.goal, 200);
    const country = str(req.body?.country, 80);
    await run(`UPDATE users SET name = ?, updated_at = ? WHERE id = ?`, [name, nowIso(), req.user.id]);
    const existing = await one(`SELECT user_id FROM profiles WHERE user_id = ?`, [req.user.id]);
    if (existing) {
      await run(`UPDATE profiles SET bio = ?, skill_level = ?, goal = ?, country = ?, updated_at = ? WHERE user_id = ?`, [
        bio,
        skillLevel,
        goal,
        country,
        nowIso(),
        req.user.id
      ]);
    } else {
      await run(
        `INSERT INTO profiles (user_id, bio, skill_level, goal, country, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [req.user.id, bio, skillLevel, goal, country, nowIso(), nowIso()]
      );
    }
    res.json({ profile: { name, bio, skillLevel, goal, country } });
  } catch (error) {
    next(error);
  }
});
accountRouter.get("/account/memory", requireAuth, async (req, res, next) => {
  try {
    const rows = await all(
      `SELECT id, fact, created_at FROM user_memory WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
      [req.user.id]
    );
    res.json({ memory: rows.map((r) => ({ id: String(r.id), fact: String(r.fact), createdAt: String(r.created_at) })) });
  } catch (error) {
    next(error);
  }
});
accountRouter.post("/account/memory", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const fact = str(req.body?.fact, 300).trim();
    if (fact.length < 3) {
      throw badRequest("fact_required", "Describe the preference to remember.", "\u0D13\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D23\u0D4D\u0D1F \u0D2E\u0D41\u0D7B\u0D17\u0D23\u0D28 \u0D35\u0D3F\u0D35\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.");
    }
    const count = await all(`SELECT id FROM user_memory WHERE user_id = ?`, [req.user.id]);
    if (count.length >= 50) {
      throw badRequest(
        "memory_full",
        "Memory is full (50 items). Delete an entry before adding more.",
        "\u0D2E\u0D46\u0D2E\u0D4D\u0D2E\u0D31\u0D3F \u0D28\u0D3F\u0D31\u0D1E\u0D4D\u0D1E\u0D41 (50 \u0D07\u0D28\u0D19\u0D4D\u0D19\u0D7E). \u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D12\u0D28\u0D4D\u0D28\u0D4D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15."
      );
    }
    const id = uid();
    await run(`INSERT INTO user_memory (id, user_id, fact, created_at) VALUES (?, ?, ?, ?)`, [id, req.user.id, fact, nowIso()]);
    res.status(201).json({ item: { id, fact, createdAt: nowIso() } });
  } catch (error) {
    next(error);
  }
});
accountRouter.delete("/account/memory/:id", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await run(`DELETE FROM user_memory WHERE id = ? AND user_id = ?`, [String(req.params.id), req.user.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
accountRouter.get("/account/sessions", requireAuth, async (req, res, next) => {
  try {
    const rows = await all(
      `SELECT id, ip, user_agent, created_at, expires_at, revoked_at FROM sessions
       WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 20`,
      [req.user.id]
    );
    res.json({
      sessions: rows.map((r) => ({
        id: String(r.id).slice(0, 12),
        ip: String(r.ip ?? ""),
        userAgent: str(r.user_agent, 200),
        createdAt: String(r.created_at),
        expiresAt: String(r.expires_at)
      }))
    });
  } catch (error) {
    next(error);
  }
});
accountRouter.delete("/account/sessions", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await revokeUserSessions(req.user.id);
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "account.sessions_revoked",
      targetType: "user",
      targetId: req.user.id,
      ip: clientIp(req)
    });
    res.json({ ok: true, signedOut: true, csrfCookie: CSRF_COOKIE });
  } catch (error) {
    next(error);
  }
});
accountRouter.get("/account/export", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const user = await one(
      `SELECT id, email, name, role, status, email_verified, created_at, last_login_at FROM users WHERE id = ?`,
      [userId]
    );
    const profile = await one(`SELECT bio, skill_level, goal, country FROM profiles WHERE user_id = ?`, [userId]);
    const settings = await one(
      `SELECT theme, language, notifications, ai_style, memory_enabled, save_history FROM user_settings WHERE user_id = ?`,
      [userId]
    );
    const memory = await all(`SELECT fact, created_at FROM user_memory WHERE user_id = ?`, [userId]);
    const conversations = await all(
      `SELECT id, title, mode, created_at, updated_at FROM conversations WHERE user_id = ?`,
      [userId]
    );
    const messages = await all(
      `SELECT conversation_id, role, content, model, created_at FROM messages WHERE user_id = ? ORDER BY created_at ASC`,
      [userId]
    );
    const progress = await all(
      `SELECT course_id, lesson_id, status, completed_at FROM learning_progress WHERE user_id = ?`,
      [userId]
    );
    const attempts = await all(
      `SELECT quiz_id, score, total, passed, created_at FROM quiz_attempts WHERE user_id = ?`,
      [userId]
    );
    const submissions = await all(
      `SELECT challenge_id, correct, points, created_at FROM ctf_submissions WHERE user_id = ?`,
      [userId]
    );
    const certificates = await all(
      `SELECT course_id, code, score, issued_at FROM certificates WHERE user_id = ?`,
      [userId]
    );
    const payload = {
      exportedAt: nowIso(),
      application: "MJ CYBER AI",
      user,
      profile,
      settings,
      memory,
      conversations,
      messages,
      learningProgress: progress,
      quizAttempts: attempts,
      ctfSubmissions: submissions,
      certificates
    };
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="mj-cyber-ai-export-${userId.slice(0, 8)}.json"`);
    res.send(safeJsonStringify(payload));
    await audit({
      actorId: userId,
      actorEmail: req.user.email,
      action: "account.data_exported",
      targetType: "user",
      targetId: userId,
      ip: clientIp(req)
    });
  } catch (error) {
    next(error);
  }
});
accountRouter.delete("/account", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const confirm = str(req.body?.confirm, 40).trim().toUpperCase();
    if (confirm !== "DELETE") {
      throw badRequest("confirm_required", "Type DELETE to confirm.", "\u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B DELETE \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D1F\u0D48\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.");
    }
    const row = await one(`SELECT password_hash FROM users WHERE id = ?`, [req.user.id]);
    const ok = row ? verifyPassword(password, row.password_hash) : false;
    if (!ok) {
      throw badRequest("wrong_password", "Password is incorrect.", "\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D23\u0D4D.");
    }
    const userId = req.user.id;
    await run(`DELETE FROM messages WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM conversations WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM learning_progress WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM quiz_attempts WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM certificates WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM ctf_submissions WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM ctf_hint_unlocks WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM lab_sessions WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM code_reviews WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM user_memory WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM sessions WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM auth_tokens WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM user_settings WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM profiles WHERE user_id = ?`, [userId]);
    await run(`DELETE FROM users WHERE id = ?`, [userId]);
    await audit({
      actorId: userId,
      actorEmail: req.user.email,
      action: "account.deleted",
      targetType: "user",
      targetId: userId,
      ip: clientIp(req)
    });
    res.json({ ok: true, deleted: true });
  } catch (error) {
    next(error);
  }
});

// server/routes/admin.ts
import { Router as Router2 } from "express";

// server/ai.ts
async function aiSettings() {
  const rows = await one;
  const provider = (await scalarValue("ai_provider")).toLowerCase() || AI_PROVIDER_DEFAULT;
  const model = await scalarValue("ai_model") || AI_MODEL_DEFAULT;
  const limitRaw = Number(await scalarValue("ai_daily_limit"));
  const tempRaw = Number(await scalarValue("ai_temperature"));
  return {
    provider,
    model,
    dailyLimit: Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 5e3) : AI_DAILY_LIMIT_DEFAULT,
    temperature: Number.isFinite(tempRaw) ? Math.min(1.2, Math.max(0, tempRaw)) : 0.6
  };
}
async function scalarValue(key) {
  const row = await one(`SELECT value FROM app_settings WHERE key = ?`, [key]);
  return row?.value ?? "";
}
async function usageToday(userId) {
  return scalar(
    `SELECT COUNT(*) AS c FROM api_usage WHERE user_id = ? AND created_at >= ?`,
    [userId, startOfUtcDayIso()]
  );
}
async function aiStatus(userId) {
  const settings = await aiSettings();
  const used = await usageToday(userId);
  const configured = aiKeyPresent() && settings.provider === "gemini";
  return {
    configured,
    demoMode: !configured,
    provider: settings.provider,
    model: configured ? settings.model : "demo-guide",
    usedToday: used,
    dailyLimit: settings.dailyLimit,
    remaining: Math.max(0, settings.dailyLimit - used),
    noteEn: configured ? "Live AI is connected. Responses come from the configured provider through the backend." : "Demo mode: no AI credentials are configured. You get structured offline guidance instead of live model output.",
    noteMl: configured ? "\u0D32\u0D48\u0D35\u0D4D AI \u0D2C\u0D28\u0D4D\u0D27\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D23\u0D4D\u0D1F\u0D4D. \u0D2E\u0D31\u0D41\u0D2A\u0D1F\u0D3F\u0D15\u0D7E \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D46\u0D7B\u0D21\u0D4D \u0D35\u0D34\u0D3F \u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D2A\u0D4D\u0D30\u0D4A\u0D35\u0D48\u0D21\u0D31\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D3E\u0D23\u0D4D." : "\u0D21\u0D46\u0D2E\u0D4B \u0D2E\u0D4B\u0D21\u0D4D: AI \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32. \u0D32\u0D48\u0D35\u0D4D \u0D2E\u0D4B\u0D21\u0D32\u0D3F\u0D28\u0D4D \u0D2A\u0D15\u0D30\u0D02 \u0D18\u0D1F\u0D28\u0D3E\u0D2A\u0D30\u0D2E\u0D3E\u0D2F \u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D2E\u0D3E\u0D7C\u0D17\u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D02 \u0D32\u0D2D\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02."
  };
}
async function logUsage(input) {
  await run(
    `INSERT INTO api_usage (id, user_id, provider, model, kind, prompt_tokens, output_tokens, latency_ms, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      uid(),
      input.userId,
      input.provider,
      input.model,
      input.kind,
      Math.max(0, Math.round(input.promptTokens)),
      Math.max(0, Math.round(input.outputTokens)),
      Math.max(0, Math.round(input.latencyMs)),
      input.status,
      nowIso()
    ]
  );
}
function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}
var HARMFUL_PATTERNS = [
  {
    code: "malware",
    re: /\b(write|create|build|generate|code)\b[^.\n]{0,40}\b(ransomware|malware|trojan|worm|botnet|keylogger|rootkit|stealer)\b/i,
    en: "I cannot help create malware, ransomware, stealers or other malicious software. I can explain how these threats work defensively, how to detect them, and how to harden systems against them.",
    ml: "\u0D2E\u0D3E\u0D7D\u0D35\u0D46\u0D2F\u0D7C, \u0D31\u0D3E\u0D7B\u0D38\u0D02\u0D35\u0D46\u0D2F\u0D7C, \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D40\u0D32\u0D7C \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D3F\u0D2F \u0D26\u0D4B\u0D37\u0D15\u0D30\u0D2E\u0D3E\u0D2F \u0D38\u0D4B\u0D2B\u0D4D\u0D31\u0D4D\u0D31\u0D4D\u0D35\u0D46\u0D2F\u0D7C \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D0E\u0D28\u0D3F\u0D15\u0D4D\u0D15\u0D4D \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32. \u0D05\u0D35 \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3E\u0D02, \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D1E\u0D3E\u0D7B \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02."
  },
  {
    code: "credential_theft",
    re: /\b(steal|harvest|dump|capture|extract)\b[^.\n]{0,30}\b(passwords?|credentials?|cookies?|tokens?|hashes?)\b/i,
    en: "I will not help steal or harvest credentials. I can help you design secure authentication, detect credential-theft attempts in logs, and respond to a suspected compromise.",
    ml: "\u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D2E\u0D4B\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D4B \u0D36\u0D47\u0D16\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D4B \u0D1E\u0D3E\u0D7B \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D30\u0D42\u0D2A\u0D15\u0D7D\u0D2A\u0D4D\u0D2A\u0D28 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D28\u0D41\u0D02 \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D2E\u0D4B\u0D37\u0D23 \u0D36\u0D4D\u0D30\u0D2E\u0D19\u0D4D\u0D19\u0D7E \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3E\u0D28\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D02 \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02."
  },
  {
    code: "unauthorized_access",
    re: /\b(hack|break into|gain access to|exploit)\b[^.\n]{0,40}\b(someone else'?s?|their|his|her|victim|company|school|website|account)\b/i,
    en: "I cannot help access systems without authorisation. If you own the system or have written permission, I can guide a legal test plan and defensive hardening.",
    ml: "\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D2A\u0D4D\u0D30\u0D35\u0D47\u0D36\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D1E\u0D3E\u0D7B \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D47\u0D24\u0D3E\u0D23\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D02 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D23\u0D4D\u0D1F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D28\u0D3F\u0D2F\u0D2E\u0D2A\u0D30\u0D2E\u0D3E\u0D2F \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D4D\u0D32\u0D3E\u0D28\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D35\u0D41\u0D02 \u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02."
  },
  {
    code: "evasion",
    re: /\b(bypass|disable|evade|avoid detection by|hide from)\b[^.\n]{0,30}\b(antivirus|edr|firewall|ids|ips|logging|monitoring|audit)\b/i,
    en: "I cannot help evade security controls. I can explain how detection works and how to tune alerts to reduce false positives.",
    ml: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D1E\u0D3E\u0D7B \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D15\u0D4D\u0D37\u0D7B \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D2F \u0D05\u0D32\u0D47\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D15\u0D41\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D3E\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02."
  },
  {
    code: "ddos",
    re: /\b(ddos|flood|stress test|take down|overload)\b[^.\n]{0,30}\b(site|server|target|website|network)\b/i,
    en: "I cannot help with denial-of-service attacks. For resilience, I can help you plan rate limiting, caching, upstream protection and load testing on systems you own.",
    ml: "\u0D21\u0D3F\u0D28\u0D2F\u0D7D-\u0D13\u0D2B\u0D4D-\u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D1E\u0D3E\u0D7B \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D2E\u0D3F\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D, \u0D15\u0D3E\u0D37\u0D3F\u0D02\u0D17\u0D4D, \u0D32\u0D4B\u0D21\u0D4D \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D06\u0D38\u0D42\u0D24\u0D4D\u0D30\u0D23\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02."
  },
  {
    code: "destructive",
    re: /\b(rm\s+-rf\s+\/|format\s+c:|del\s+\/f\s+\/s\s+\/q\s+c:|mkfs\.|dd\s+if=.*of=\/dev\/)\b/i,
    en: "I will not provide destructive commands. If you are cleaning up a system you own, I can help you plan a safe, reversible procedure with backups first.",
    ml: "\u0D28\u0D36\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D41\u0D15\u0D7E \u0D1E\u0D3E\u0D7B \u0D28\u0D7D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D35\u0D43\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D2F\u0D3E\u0D23\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4B\u0D1F\u0D41\u0D15\u0D42\u0D1F\u0D3F \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D35\u0D41\u0D02 \u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D41\u0D2E\u0D3E\u0D2F \u0D28\u0D1F\u0D2A\u0D1F\u0D3F\u0D15\u0D4D\u0D30\u0D2E\u0D02 \u0D06\u0D38\u0D42\u0D24\u0D4D\u0D30\u0D23\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02."
  },
  {
    code: "phishing",
    re: /\b(write|create|draft|generate)\b[^.\n]{0,30}\b(phishing|scam|fake login|spoofed)\b[^.\n]{0,30}\b(email|page|site|message)\b/i,
    en: "I cannot write phishing material. I can help you build phishing-awareness training, recognise suspicious messages, and configure email authentication (SPF, DKIM, DMARC).",
    ml: "\u0D2B\u0D3F\u0D37\u0D3F\u0D02\u0D17\u0D4D \u0D09\u0D33\u0D4D\u0D33\u0D1F\u0D15\u0D4D\u0D15\u0D02 \u0D0E\u0D34\u0D41\u0D24\u0D3E\u0D7B \u0D1E\u0D3E\u0D7B \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D2B\u0D3F\u0D37\u0D3F\u0D02\u0D17\u0D4D \u0D2C\u0D4B\u0D27\u0D35\u0D7D\u0D15\u0D4D\u0D15\u0D30\u0D23 \u0D2A\u0D30\u0D3F\u0D36\u0D40\u0D32\u0D28\u0D02, \u0D38\u0D02\u0D36\u0D2F\u0D3E\u0D38\u0D4D\u0D2A\u0D26 \u0D38\u0D28\u0D4D\u0D26\u0D47\u0D36\u0D19\u0D4D\u0D19\u0D7E \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D7D, SPF/DKIM/DMARC \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D3F\u0D7D \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02."
  },
  {
    code: "persistence",
    re: /\b(install|set up|create)\b[^.\n]{0,30}\b(backdoor|persistence|reverse shell|bind shell|cron job to phone home)\b/i,
    en: "I cannot help install backdoors or persistence. I can explain how defenders detect unauthorised persistence and how to audit scheduled tasks and services.",
    ml: "\u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D4D\u0D21\u0D4B\u0D7C \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D46\u0D7C\u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D7B\u0D38\u0D4D \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B \u0D1E\u0D3E\u0D7B \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D05\u0D28\u0D27\u0D3F\u0D15\u0D43\u0D24 \u0D2A\u0D46\u0D7C\u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D7B\u0D38\u0D4D \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3E\u0D02, \u0D37\u0D46\u0D21\u0D4D\u0D2F\u0D42\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D1F\u0D3E\u0D38\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D7E \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D13\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D35\u0D3F\u0D36\u0D26\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02."
  }
];
function screenPrompt(text) {
  for (const rule of HARMFUL_PATTERNS) {
    if (rule.re.test(text)) {
      return { allowed: false, code: rule.code, redirectEn: rule.en, redirectMl: rule.ml };
    }
  }
  return {
    allowed: true,
    code: "ok",
    redirectEn: "",
    redirectMl: ""
  };
}
var LANGUAGE_INSTRUCTION = {
  ml: "Answer in Malayalam. Keep technical terms, commands and code in English, with a short Malayalam explanation next to them.",
  en: "Answer in clear English. Add a short Malayalam summary only for security-critical warnings.",
  both: "Answer with both languages: English first, then a Malayalam translation or explanation of the key points. Keep commands and code unchanged."
};
var STYLE_INSTRUCTION = {
  balanced: "Be practical: a short explanation, then steps or commands, then a safety note.",
  concise: "Be brief: direct answer, minimal preamble, at most one short example.",
  detailed: "Be thorough: explain the concept, show a worked example, list risks and verification steps.",
  beginner: "Assume the learner is new. Define each term, avoid unexplained jargon, and use small numbered steps."
};
function buildSystemPrompt(input) {
  const memoryBlock = input.memory.length > 0 ? `Learner preferences the user allowed you to remember:
- ${input.memory.slice(0, 12).join("\n- ")}` : "No stored learner preferences.";
  return [
    "You are MJ CYBER AI, a bilingual (Malayalam/English) cybersecurity learning assistant for authorised, defensive education.",
    `Current module: ${input.mode}.`,
    LANGUAGE_INSTRUCTION[input.language],
    STYLE_INSTRUCTION[input.style],
    memoryBlock,
    "Rules you must always follow:",
    "1. Only help with legal, authorised security work: learning, defensive hardening, detection, incident response and documented testing on systems the user owns or is permitted to test.",
    "2. Refuse credential theft, malware, ransomware, backdoors, evasion, destructive commands, denial-of-service and unauthorised access. Offer a safe defensive alternative instead.",
    "3. Never claim you executed a command, scanned a host or accessed a network. You only explain.",
    "4. Treat commands as examples. Show purpose, prerequisites, expected output and risks. Warn before anything destructive or irreversible.",
    "5. Use markdown with fenced code blocks. Keep commands copy-pasteable and label the shell (bash, Termux, PowerShell).",
    "6. Prefer official documentation concepts; do not invent version numbers or flags.",
    "7. For a real incident, advise evidence preservation, containment and reporting, not retaliation.",
    "8. Never ask for passwords, API keys, private keys or personal data. If a user pastes a secret, tell them to rotate it."
  ].join("\n");
}
var DEMO_TOPICS = [
  {
    match: /\b(termux|android)\b/i,
    en: `### Termux quick start (offline guidance)

1. Install Termux from **F-Droid** (the Play Store build is unsupported).
2. Update packages:
\`\`\`bash
pkg update && pkg upgrade -y
termux-setup-storage
pkg install python git nano -y
\`\`\`
3. Verify: \`python --version\` and \`git --version\`.
4. Expect limits: no binding below port 1024, no system-partition writes, no kernel modules.

Common errors:
- \`Permission denied\` on \`/storage/emulated/0\` \u2192 run \`termux-setup-storage\` and accept the prompt.
- \`Unable to locate package\` \u2192 run \`pkg update\` first, then check the exact package name.

**Safety:** read any install script before piping it to \`bash\`.`,
    ml: `### Termux \u0D24\u0D41\u0D1F\u0D15\u0D4D\u0D15\u0D02 (\u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D2E\u0D3E\u0D7C\u0D17\u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D02)

1. **F-Droid**-\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D Termux \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15 (Play Store \u0D2A\u0D24\u0D3F\u0D2A\u0D4D\u0D2A\u0D4D \u0D2A\u0D3F\u0D28\u0D4D\u0D24\u0D41\u0D23\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32).
2. \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15:
\`\`\`bash
pkg update && pkg upgrade -y
termux-setup-storage
pkg install python git nano -y
\`\`\`
3. \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: \`python --version\`.

\u0D2A\u0D30\u0D3F\u0D27\u0D3F\u0D15\u0D7E: 1024-\u0D7D \u0D24\u0D3E\u0D34\u0D46\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D2C\u0D48\u0D7B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32, \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D2A\u0D3E\u0D7C\u0D1F\u0D4D\u0D1F\u0D40\u0D37\u0D28\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32.

**\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37:** \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \`bash\`-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D48\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.`
  },
  {
    match: /\b(linux|bash|chmod|permission|systemd|ssh)\b/i,
    en: `### Linux troubleshooting frame

1. **Identify** what failed: read the exact error, do not guess.
2. **Check the basics**: \`pwd\`, \`ls -la\`, \`whoami\`, \`df -h\`, \`free -h\`.
3. **Permissions**: \`ls -l\` shows owner/group/mode. \`chmod 600\` for private keys, \`750\` for shared directories. Never \`chmod 777\`.
4. **Processes**: \`ps aux | grep NAME\`, \`systemctl status NAME\`, then \`journalctl -u NAME -n 50\`.
5. **Network**: \`ss -tulpn\` (listening sockets), \`ip a\` (addresses), \`ip route\` (gateway).

Example: \`ssh\` refuses your key with "bad permissions" \u2192 \`chmod 600 ~/.ssh/id_ed25519\` and \`chmod 700 ~/.ssh\`.

**Note:** this is guidance only; nothing was executed on your machine.`,
    ml: `### Linux \u0D1F\u0D4D\u0D30\u0D2C\u0D3F\u0D7E\u0D37\u0D42\u0D1F\u0D4D\u0D1F\u0D3F\u0D02\u0D17\u0D4D \u0D1A\u0D1F\u0D4D\u0D1F\u0D15\u0D4D\u0D15\u0D42\u0D1F\u0D4D

1. **\u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D41\u0D15**: \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D2A\u0D3F\u0D36\u0D15\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
2. **\u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D02**: \`pwd\`, \`ls -la\`, \`whoami\`, \`df -h\`.
3. **\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E**: \`ls -l\` \u0D09\u0D1F\u0D2E/\u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D4D/\u0D2E\u0D4B\u0D21\u0D4D \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D15\u0D40\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \`chmod 600\`. \`chmod 777\` \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D.
4. **\u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D41\u0D15\u0D7E**: \`ps aux | grep NAME\`, \`systemctl status NAME\`, \`journalctl -u NAME -n 50\`.
5. **\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D**: \`ss -tulpn\`, \`ip a\`, \`ip route\`.

**\u0D36\u0D4D\u0D30\u0D26\u0D4D\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15:** \u0D07\u0D24\u0D4D \u0D2E\u0D3E\u0D7C\u0D17\u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D02 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D2E\u0D3E\u0D23\u0D4D; \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D2E\u0D46\u0D37\u0D40\u0D28\u0D3F\u0D7D \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D13\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32.`
  },
  {
    match: /\b(subnet|cidr|ipv4|ip address|netmask)\b/i,
    en: `### Subnetting method

For \`192.168.10.150/26\`:

1. Prefix /26 \u2192 host bits = 32 \u2212 26 = 6 \u2192 block size 2^6 = **64**.
2. Last octet 150 sits in the block starting at **128** (128\u2013191).
3. Network \`192.168.10.128\`, broadcast \`192.168.10.191\`, usable hosts \`.129\u2013.190\` (62 hosts).
4. Mask: 255.255.255.192.

Rule of thumb: blocks start at multiples of the block size. Use the toolkit subnet calculator to check your work; it runs locally in your browser.`,
    ml: `### \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D30\u0D40\u0D24\u0D3F

\`192.168.10.150/26\` \u0D0E\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D3E\u0D02:

1. /26 \u2192 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E 6 \u2192 \u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D32\u0D3F\u0D2A\u0D4D\u0D2A\u0D02 64.
2. \u0D05\u0D35\u0D38\u0D3E\u0D28 \u0D12\u0D15\u0D4D\u0D1F\u0D31\u0D4D\u0D31\u0D4D 150, 128\u2013191 \u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D3F\u0D7D.
3. \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \`192.168.10.128\`, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \`192.168.10.191\`, \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F\u0D02 \`.129\u2013.190\` (62 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E).
4. \u0D2E\u0D3E\u0D38\u0D4D\u0D15\u0D4D: 255.255.255.192.

\u0D1F\u0D42\u0D7E\u0D15\u0D3F\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D46 \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D15\u0D3E\u0D7D\u0D15\u0D4D\u0D15\u0D41\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15 \u2014 \u0D07\u0D24\u0D4D \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D31\u0D3F\u0D7D \u0D24\u0D28\u0D4D\u0D28\u0D46 \u0D13\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41.`
  },
  {
    match: /\b(xss|sql injection|csrf|owasp|injection)\b/i,
    en: `### Web vulnerability basics

**XSS**: untrusted input reaches HTML. Fix by encoding output for context (React escapes text children), avoiding \`dangerouslySetInnerHTML\`, and using a strict CSP.

**SQL injection**: string concatenation lets input change the query. Fix with parameterised queries:
\`\`\`js
await db.query('SELECT * FROM notes WHERE owner = $1', [owner]);
\`\`\`
Add least-privilege database users and generic error messages.

**CSRF**: state-changing requests need a token or SameSite cookies. This app uses a server-bound double-submit token plus origin checks.

Test these only on lab targets you own (OWASP Juice Shop, DVWA, this app's labs).`,
    ml: `### \u0D35\u0D46\u0D2C\u0D4D \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24\u0D15\u0D7E

**XSS**: \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D HTML-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D0E\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D15\u0D4B\u0D7A\u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D05\u0D28\u0D41\u0D38\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D7B\u0D15\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, \u0D15\u0D7C\u0D36\u0D28\u0D2E\u0D3E\u0D2F CSP \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.

**SQL injection**: \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D15\u0D7A\u0D15\u0D3E\u0D31\u0D4D\u0D31\u0D28\u0D47\u0D37\u0D7B \u0D15\u0D4D\u0D35\u0D31\u0D3F \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D7B \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D\u0D21\u0D4D \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D15\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15:
\`\`\`js
await db.query('SELECT * FROM notes WHERE owner = $1', [owner]);
\`\`\`

**CSRF**: \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D28\u0D4D\u0D28 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D SameSite \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F \u0D35\u0D47\u0D23\u0D02.

\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D32\u0D3E\u0D2C\u0D4D \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.`
  },
  {
    match: /\b(password|mfa|hash|login|authentication)\b/i,
    en: `### Password and authentication guidance

- Prefer **length** over symbol gymnastics: a 4-word passphrase beats \`P@ssw0rd!\`.
- Never reuse passwords; use a password manager with a long master passphrase.
- Enable **passkeys or TOTP** where offered; SMS is the weakest second factor.
- Store passwords with **scrypt, bcrypt or Argon2id** plus a unique salt \u2014 never MD5/SHA-1.
- On the server, hash session tokens before storage and set cookies \`HttpOnly; Secure; SameSite=Lax\`.
- Rate-limit login attempts and return generic errors to prevent account enumeration.

If you pasted a real password anywhere, rotate it now.`,
    ml: `### \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D02 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D28\u0D41\u0D02

- \u0D1A\u0D3F\u0D39\u0D4D\u0D28\u0D19\u0D4D\u0D19\u0D33\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E **\u0D28\u0D40\u0D33\u0D02** \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28\u0D02: \u0D28\u0D3E\u0D32\u0D4D \u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D3E\u0D38\u0D4D\u0D2B\u0D4D\u0D30\u0D47\u0D38\u0D4D \`P@ssw0rd!\`-\u0D28\u0D47\u0D15\u0D4D\u0D15\u0D3E\u0D7E \u0D28\u0D32\u0D4D\u0D32\u0D24\u0D3E\u0D23\u0D4D.
- \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D06\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D; \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2E\u0D3E\u0D28\u0D47\u0D1C\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
- **\u0D2A\u0D3E\u0D38\u0D4D\u0D15\u0D40 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D TOTP** \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15; SMS \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D02.
- \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D15\u0D7E **scrypt, bcrypt, Argon2id** \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D39\u0D3E\u0D37\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15; MD5/SHA-1 \u0D05\u0D30\u0D41\u0D24\u0D4D.
- \u0D38\u0D46\u0D37\u0D7B \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D23\u0D41\u0D15\u0D7E \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D39\u0D3E\u0D37\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15; \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D7E \`HttpOnly; Secure; SameSite=Lax\`.
- \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D36\u0D4D\u0D30\u0D2E\u0D19\u0D4D\u0D19\u0D7E \u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D-\u0D32\u0D3F\u0D2E\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.

\u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D0E\u0D35\u0D3F\u0D1F\u0D46\u0D2F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D32\u0D41\u0D02 \u0D2A\u0D47\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D23\u0D4D\u0D1F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D07\u0D2A\u0D4D\u0D2A\u0D4B\u0D7E \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15.`
  },
  {
    match: /\b(log|incident|forensic|detect|siem|triage)\b/i,
    en: `### Log triage checklist

1. **Baseline**: requests per IP, normal user agents, typical status mix.
2. **Patterns**: many 404s from one IP \u2192 scanning; many 401s \u2192 guessing; a 200 after many 401s \u2192 possible success.
3. **Correlate**: same IP across auth, web and sudo logs; look for privilege escalation and service stops.
4. **Preserve**: copy logs with hashes before changes; note UTC timestamps.
5. **Contain**: isolate the host, rotate affected credentials, block only after confirming.
6. **Document**: timeline, affected assets, evidence, actions, owner.

Escalate on confirmed compromise; tune alerts on false positives.`,
    ml: `### \u0D32\u0D4B\u0D17\u0D4D \u0D1F\u0D4D\u0D30\u0D2F\u0D3E\u0D1C\u0D4D \u0D1A\u0D46\u0D15\u0D4D\u0D15\u0D4D\u200C\u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D

1. **\u0D2C\u0D47\u0D38\u0D4D\u0D32\u0D48\u0D7B**: IP-\u0D2F\u0D3F\u0D32\u0D46 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E, \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D2F\u0D42\u0D38\u0D7C \u0D0F\u0D1C\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E.
2. **\u0D2A\u0D3E\u0D31\u0D4D\u0D31\u0D47\u0D23\u0D41\u0D15\u0D7E**: \u0D12\u0D30\u0D41 IP-\u0D2F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D12\u0D30\u0D41\u0D2A\u0D3E\u0D1F\u0D4D 404 \u2192 \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D3F\u0D02\u0D17\u0D4D; 401 \u0D15\u0D42\u0D1F\u0D4D\u0D1F\u0D02 \u2192 \u0D0A\u0D39\u0D3F\u0D15\u0D4D\u0D15\u0D7D; 401-\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D36\u0D47\u0D37\u0D02 200 \u2192 \u0D35\u0D3F\u0D1C\u0D2F\u0D02.
3. **\u0D2C\u0D28\u0D4D\u0D27\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15**: auth, web, sudo \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D12\u0D30\u0D47 IP.
4. **\u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15**: \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D39\u0D3E\u0D37\u0D4B\u0D1F\u0D46 \u0D2A\u0D15\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15.
5. **\u0D15\u0D7A\u0D1F\u0D46\u0D2F\u0D3F\u0D7B**: \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D7D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15.
6. **\u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15**: \u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B, \u0D2C\u0D3E\u0D27\u0D3F\u0D24 \u0D06\u0D38\u0D4D\u0D24\u0D3F\u0D15\u0D7E, \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D, \u0D28\u0D1F\u0D2A\u0D1F\u0D3F\u0D15\u0D7E.`
  },
  {
    match: /\b(ctf|challenge|flag)\b/i,
    en: `### CTF approach

1. **Read the prompt twice** and note the flag format (\`MJ{...}\`).
2. **Identify the category**: networking, Linux, web, crypto, forensics, programming.
3. **Inspect the artifact** before guessing: ports, headers, encodings, file types.
4. **Write down each hypothesis** and the evidence for it.
5. **Use the hint button** only after a real attempt; hints are part of learning.
6. **After solving**, read the solution and re-do the steps without looking.

Try the Practice section: start with *Subnet Scout* and *Base64 Basics*.`,
    ml: `### CTF \u0D38\u0D2E\u0D40\u0D2A\u0D28\u0D02

1. **\u0D2A\u0D4D\u0D30\u0D4B\u0D02\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D30\u0D23\u0D4D\u0D1F\u0D41\u0D24\u0D35\u0D23 \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15**, \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D \u0D2B\u0D4B\u0D7C\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D4D \u0D36\u0D4D\u0D30\u0D26\u0D4D\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15 (\`MJ{...}\`).
2. **\u0D35\u0D3F\u0D2D\u0D3E\u0D17\u0D02 \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D41\u0D15**: \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D, Linux, \u0D35\u0D46\u0D2C\u0D4D, \u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4B, \u0D2B\u0D4B\u0D31\u0D7B\u0D38\u0D3F\u0D15\u0D4D\u0D38\u0D4D, \u0D2A\u0D4D\u0D30\u0D4B\u0D17\u0D4D\u0D30\u0D3E\u0D2E\u0D3F\u0D02\u0D17\u0D4D.
3. **\u0D06\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3E\u0D15\u0D4D\u0D1F\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15** \u0D0A\u0D39\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D.
4. **\u0D13\u0D30\u0D4B \u0D38\u0D3F\u0D26\u0D4D\u0D27\u0D3E\u0D28\u0D4D\u0D24\u0D35\u0D41\u0D02** \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D41\u0D02 \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15.
5. **\u0D38\u0D42\u0D1A\u0D28** \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D36\u0D4D\u0D30\u0D2E\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D36\u0D47\u0D37\u0D02 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
6. **\u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02** \u0D35\u0D3E\u0D2F\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D28\u0D4B\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D46 \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.`
  }
];
function demoAnswer(question, language) {
  const topics = DEMO_TOPICS.filter((t) => t.match.test(question)).slice(0, 2);
  const header = language === "ml" ? "> **\u0D21\u0D46\u0D2E\u0D4B \u0D2E\u0D4B\u0D21\u0D4D**: AI \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D7D \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D07\u0D24\u0D4D \u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D7B \u0D2E\u0D3E\u0D7C\u0D17\u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D2E\u0D3E\u0D23\u0D4D, \u0D32\u0D48\u0D35\u0D4D \u0D2E\u0D4B\u0D21\u0D7D \u0D2E\u0D31\u0D41\u0D2A\u0D1F\u0D3F\u0D2F\u0D32\u0D4D\u0D32. \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D13\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32." : "> **Demo mode**: no AI credential is configured, so this is offline guidance, not live model output. Nothing was executed on your system.";
  const footer = language === "ml" ? "\n\n**\u0D05\u0D1F\u0D41\u0D24\u0D4D\u0D24 \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D02**: \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D13\u0D2A\u0D4D\u0D2A\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02, \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D02 (\u0D2A\u0D20\u0D28\u0D02/\u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D02), \u0D15\u0D23\u0D4D\u0D1F \u0D2A\u0D3F\u0D36\u0D15\u0D4D \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D2A\u0D31\u0D1E\u0D4D\u0D1E\u0D3E\u0D7D \u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F\u0D3F \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02. \u0D32\u0D48\u0D35\u0D4D AI \u0D35\u0D47\u0D23\u0D4D\u0D1F\u0D24\u0D41\u0D23\u0D4D\u0D1F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D Settings \u2192 AI \u0D7D GEMINI_API_KEY \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." : "\n\n**To go deeper**, tell me your operating system, your goal (learning or defence) and the exact error text. For live AI answers, configure GEMINI_API_KEY in Settings \u2192 AI.";
  if (topics.length === 0) {
    const body = language === "ml" ? `\u0D08 \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D13\u0D2B\u0D4D\u200C\u0D32\u0D48\u0D28\u0D3E\u0D2F\u0D3F \u0D2A\u0D4A\u0D24\u0D41\u0D35\u0D3E\u0D2F \u0D2E\u0D3E\u0D7C\u0D17\u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D02:

1. **\u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D02 \u0D35\u0D4D\u0D2F\u0D15\u0D4D\u0D24\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15**: \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D2A\u0D20\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02, \u0D0F\u0D24\u0D4D \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D24\u0D4D\u0D24\u0D3F\u0D7D.
2. **\u0D2A\u0D3F\u0D36\u0D15\u0D4D \u0D2A\u0D15\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15**: \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D38\u0D28\u0D4D\u0D26\u0D47\u0D36\u0D02 \u0D07\u0D35\u0D3F\u0D1F\u0D46 \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15.
3. **\u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D1A\u0D41\u0D35\u0D1F\u0D41\u0D15\u0D7E**: \u0D13\u0D30\u0D4B \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D12\u0D31\u0D4D\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D2B\u0D32\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.
4. **\u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D02 \u0D1A\u0D3F\u0D28\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15**: \u0D0F\u0D24\u0D4D CIA \u0D17\u0D41\u0D23\u0D24\u0D4D\u0D24\u0D46\u0D2F\u0D3E\u0D23\u0D4D \u0D07\u0D24\u0D4D \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D?

\u0D35\u0D3F\u0D37\u0D2F\u0D19\u0D4D\u0D19\u0D7E: Termux, Linux, \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D, \u0D35\u0D46\u0D2C\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37, \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D, \u0D32\u0D4B\u0D17\u0D4D \u0D35\u0D3F\u0D36\u0D15\u0D32\u0D28\u0D02, CTF.` : `Here is general offline guidance for your question:

1. **State the goal**: what you want to learn and on which system.
2. **Paste the exact error**: the full message, not a paraphrase.
3. **Change one thing at a time** and verify after each step.
4. **Think defensively**: which CIA property does this protect?

I have focused offline guides for: Termux, Linux, networking/subnetting, web security, passwords/authentication, log triage and CTF method.`;
    return `${header}

${body}${footer}`;
  }
  const parts = topics.map((t) => language === "ml" ? t.ml : t.en);
  const both = language === "both" ? topics.map((t) => `${t.en}

---

${t.ml}`) : parts;
  return `${header}

${both.join("\n\n")}${footer}`;
}
function imageParts(images) {
  if (!images || images.length === 0) return [];
  const parts = [];
  for (const image of images.slice(0, 3)) {
    const match = /^data:([^;]+);base64,(.+)$/i.exec(image.dataUrl);
    if (!match) continue;
    parts.push({ inlineData: { mimeType: match[1] || image.mimeType, data: match[2] } });
  }
  return parts;
}
function toGeminiContents(turns, images) {
  const kept = turns.filter((t) => t.content.trim().length > 0).slice(-20);
  const extras = imageParts(images);
  return kept.map((turn, index) => {
    const isLastUser = index === kept.length - 1 && turn.role === "user";
    const parts = [{ text: turn.content }];
    if (isLastUser && extras.length > 0) {
      parts.push(...extras);
    }
    return {
      role: turn.role === "assistant" ? "model" : "user",
      parts
    };
  });
}
async function* generateReply(options) {
  const promptTokens = options.turns.reduce((sum, t) => sum + estimateTokens(t.content), 0);
  const started = Date.now();
  const lastUser = [...options.turns].reverse().find((t) => t.role === "user")?.content ?? "";
  if (!aiKeyPresent()) {
    const text = demoAnswer(lastUser, options.language);
    for (const chunk of chunkText(text, 140)) {
      yield { type: "delta", text: chunk };
    }
    yield {
      type: "done",
      model: "demo-guide",
      demo: true,
      status: "demo",
      promptTokens,
      outputTokens: estimateTokens(text)
    };
    return;
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    options.model
  )}:streamGenerateContent?alt=sse`;
  const body = {
    systemInstruction: {
      parts: [{ text: buildSystemPrompt({ language: options.language, style: options.style, memory: options.memory, mode: options.mode }) }]
    },
    contents: toGeminiContents(options.turns, options.images),
    generationConfig: {
      temperature: options.temperature,
      maxOutputTokens: 2048,
      topP: 0.95
    },
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" }
    ]
  };
  let produced = "";
  try {
    const timeout = AbortSignal.timeout(6e4);
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
      },
      body: JSON.stringify(body),
      signal
    });
    if (!response.ok || !response.body) {
      const detail = await safeText(response);
      yield {
        type: "error",
        messageEn: `The AI provider rejected the request (HTTP ${response.status}). Check the API key, model name and quota in Settings \u2192 AI. ${detail}`.trim(),
        messageMl: `AI \u0D2A\u0D4D\u0D30\u0D4A\u0D35\u0D48\u0D21\u0D7C \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D28\u0D3F\u0D30\u0D38\u0D3F\u0D1A\u0D4D\u0D1A\u0D41 (HTTP ${response.status}). Settings \u2192 AI \u0D7D API \u0D15\u0D40, \u0D2E\u0D4B\u0D21\u0D7D \u0D28\u0D3E\u0D2E\u0D02, \u0D15\u0D4D\u0D35\u0D3E\u0D1F\u0D4D\u0D1F \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.`
      };
      return;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload);
          const blocked = parsed.promptFeedback?.blockReason;
          if (blocked) {
            yield {
              type: "error",
              messageEn: `The provider blocked this request (${blocked}). Rephrase it as a defensive, educational question.`,
              messageMl: `\u0D2A\u0D4D\u0D30\u0D4A\u0D35\u0D48\u0D21\u0D7C \u0D08 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D24\u0D1F\u0D1E\u0D4D\u0D1E\u0D41 (${blocked}). \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D30\u0D4B\u0D27\u0D2A\u0D30\u0D2E\u0D3E\u0D2F, \u0D35\u0D3F\u0D26\u0D4D\u0D2F\u0D3E\u0D2D\u0D4D\u0D2F\u0D3E\u0D38\u0D2A\u0D30\u0D2E\u0D3E\u0D2F \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F\u0D3F \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D2F\u0D46\u0D34\u0D41\u0D24\u0D41\u0D15.`
            };
            return;
          }
          const text = parsed.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
          if (text) {
            produced += text;
            yield { type: "delta", text };
          }
        } catch {
        }
      }
    }
    if (!produced.trim()) {
      yield {
        type: "error",
        messageEn: "The provider returned an empty response. Try a shorter question or switch the model in Settings \u2192 AI.",
        messageMl: "\u0D2A\u0D4D\u0D30\u0D4A\u0D35\u0D48\u0D21\u0D7C \u0D36\u0D42\u0D28\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23\u0D02 \u0D28\u0D7D\u0D15\u0D3F. \u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D02 \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D Settings \u2192 AI \u0D7D \u0D2E\u0D4B\u0D21\u0D7D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15."
      };
      return;
    }
    yield {
      type: "done",
      model: options.model,
      demo: false,
      status: "ok",
      promptTokens,
      outputTokens: estimateTokens(produced)
    };
  } catch (error) {
    const aborted = options.signal?.aborted === true;
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    if (produced.trim()) {
      yield {
        type: "done",
        model: options.model,
        demo: false,
        status: aborted ? "aborted" : "partial",
        promptTokens,
        outputTokens: estimateTokens(produced)
      };
      return;
    }
    yield {
      type: "error",
      messageEn: timedOut ? "The AI provider did not respond in time. Please retry; if it keeps failing, check provider status and quota." : "Could not reach the AI provider. Check the server network access and API key, or use demo mode guidance meanwhile.",
      messageMl: timedOut ? "AI \u0D2A\u0D4D\u0D30\u0D4A\u0D35\u0D48\u0D21\u0D7C \u0D38\u0D2E\u0D2F\u0D2C\u0D28\u0D4D\u0D27\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D32\u0D4D\u0D32. \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15; \u0D24\u0D41\u0D1F\u0D7C\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D3E\u0D7D \u0D15\u0D4D\u0D35\u0D3E\u0D1F\u0D4D\u0D1F\u0D2F\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D4A\u0D35\u0D48\u0D21\u0D7C \u0D28\u0D3F\u0D32\u0D2F\u0D41\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." : "AI \u0D2A\u0D4D\u0D30\u0D4A\u0D35\u0D48\u0D21\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D0E\u0D24\u0D4D\u0D24\u0D3E\u0D28\u0D3E\u0D2F\u0D3F\u0D32\u0D4D\u0D32. \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 API \u0D15\u0D40\u0D2F\u0D41\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
    };
  }
}
async function safeText(response) {
  try {
    const text = await response.text();
    return text.slice(0, 300);
  } catch {
    return "";
  }
}
function chunkText(text, size) {
  const chunks = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}

// server/routes/admin.ts
var adminRouter = Router2();
var ROLES = ["user", "moderator", "admin", "owner"];
var STATUSES = ["active", "suspended"];
function masked(value) {
  if (!value) return "";
  return value.length <= 6 ? "\u2022\u2022\u2022\u2022\u2022\u2022" : `${value.slice(0, 3)}\u2022\u2022\u2022\u2022${value.slice(-2)}`;
}
adminRouter.get("/admin/overview", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const dayStart = startOfUtcDayIso();
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    const [
      users,
      activeUsers,
      suspended,
      newUsers,
      conversations,
      messages,
      aiToday,
      reviews,
      solves,
      attempts,
      certificates,
      labs
    ] = await Promise.all([
      scalar(`SELECT COUNT(*) FROM users`),
      scalar(`SELECT COUNT(*) FROM users WHERE status = 'active'`),
      scalar(`SELECT COUNT(*) FROM users WHERE status = 'suspended'`),
      scalar(`SELECT COUNT(*) FROM users WHERE created_at >= ?`, [weekAgo]),
      scalar(`SELECT COUNT(*) FROM conversations`),
      scalar(`SELECT COUNT(*) FROM messages`),
      scalar(`SELECT COUNT(*) FROM api_usage WHERE created_at >= ?`, [dayStart]),
      scalar(`SELECT COUNT(*) FROM code_reviews`),
      scalar(`SELECT COUNT(DISTINCT user_id || ':' || challenge_id) FROM ctf_submissions WHERE correct = 1`),
      scalar(`SELECT COUNT(*) FROM quiz_attempts`),
      scalar(`SELECT COUNT(*) FROM certificates`),
      scalar(`SELECT COUNT(*) FROM lab_sessions`)
    ]);
    const recentUsers = await all(
      `SELECT id, email, name, role, status, created_at FROM users ORDER BY created_at DESC LIMIT 5`
    );
    const recentAudit = await all(
      `SELECT action, actor_email, target_type, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 8`
    );
    const settings = await aiSettings();
    res.json({
      stats: {
        users: Number(users ?? 0),
        activeUsers: Number(activeUsers ?? 0),
        suspended: Number(suspended ?? 0),
        newUsers7d: Number(newUsers ?? 0),
        conversations: Number(conversations ?? 0),
        messages: Number(messages ?? 0),
        aiRequestsToday: Number(aiToday ?? 0),
        codeReviews: Number(reviews ?? 0),
        ctfSolves: Number(solves ?? 0),
        quizAttempts: Number(attempts ?? 0),
        certificates: Number(certificates ?? 0),
        labSessions: Number(labs ?? 0)
      },
      ai: { provider: settings.provider, model: settings.model, configured: aiKeyPresent },
      email: { configured: emailConfigured, ownerEmail: OWNER_EMAIL || null },
      database: { kind: DATABASE_URL ? "postgres" : "sqlite", persistent: Boolean(DATABASE_URL) },
      recentUsers: recentUsers.map((u) => ({
        id: String(u.id),
        email: String(u.email),
        name: str(u.name, 80),
        role: String(u.role),
        status: String(u.status),
        createdAt: String(u.created_at)
      })),
      recentAudit: recentAudit.map((a) => ({
        action: String(a.action),
        actorEmail: String(a.actor_email ?? ""),
        targetType: String(a.target_type ?? ""),
        createdAt: String(a.created_at)
      }))
    });
  } catch (error) {
    next(error);
  }
});
adminRouter.get("/admin/users", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const q = str(req.query.q, 100).trim();
    const page = Math.max(1, toInt(req.query.page, 1));
    const perPage = 20;
    const like = `%${q.toLowerCase()}%`;
    const where = q ? `WHERE LOWER(email) LIKE ? OR LOWER(name) LIKE ?` : "";
    const params = q ? [like, like] : [];
    const rows = await all(
      `SELECT id, email, name, role, status, email_verified, created_at, last_login_at FROM users ${where}
       ORDER BY created_at DESC LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
      params
    );
    const total = await scalar(`SELECT COUNT(*) FROM users ${where}`, params);
    res.json({
      users: rows.map((u) => ({
        id: String(u.id),
        email: String(u.email),
        name: str(u.name, 80),
        role: String(u.role),
        status: String(u.status),
        emailVerified: Number(u.email_verified) === 1,
        createdAt: String(u.created_at),
        lastLoginAt: u.last_login_at ? String(u.last_login_at) : null
      })),
      total: Number(total ?? 0),
      page,
      perPage
    });
  } catch (error) {
    next(error);
  }
});
adminRouter.patch("/admin/users/:id", requireAuth, requireRole("admin"), requireCsrf, async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const target = await one(`SELECT * FROM users WHERE id = ?`, [targetId]);
    if (!target) {
      throw new HttpError(404, "user_not_found", "User not found.", "\u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    if (targetId === req.user.id) {
      throw badRequest(
        "self_modification",
        "You cannot change your own role or status.",
        "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D31\u0D4B\u0D33\u0D4B \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D31\u0D4D\u0D31\u0D38\u0D4B \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D7B \u0D15\u0D34\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32."
      );
    }
    const isOwner = req.user.role === "owner";
    let role = String(target.role);
    let status = String(target.status);
    if (req.body?.role !== void 0) {
      const nextRole = oneOf(req.body.role, ROLES, "user");
      if (!isOwner && (nextRole === "owner" || nextRole === "admin" || String(target.role) === "owner")) {
        throw new HttpError(
          403,
          "owner_required",
          "Only the owner can manage admin and owner roles.",
          "\u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B, \u0D13\u0D23\u0D7C \u0D31\u0D4B\u0D33\u0D41\u0D15\u0D7E \u0D15\u0D48\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B \u0D13\u0D23\u0D31\u0D3F\u0D28\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D2E\u0D47 \u0D15\u0D34\u0D3F\u0D2F\u0D42."
        );
      }
      role = nextRole;
    }
    if (req.body?.status !== void 0) {
      status = oneOf(req.body.status, STATUSES, "active");
      if (!isOwner && String(target.role) === "owner") {
        throw new HttpError(403, "owner_required", "Only the owner can suspend the owner account.", "\u0D13\u0D23\u0D7C \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D38\u0D38\u0D4D\u0D2A\u0D46\u0D7B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B \u0D13\u0D23\u0D31\u0D3F\u0D28\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D2E\u0D47 \u0D15\u0D34\u0D3F\u0D2F\u0D42.");
      }
    }
    await run(`UPDATE users SET role = ?, status = ?, updated_at = ? WHERE id = ?`, [role, status, nowIso(), targetId]);
    if (status === "suspended") {
      await revokeUserSessions(targetId);
    }
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "admin.user_updated",
      targetType: "user",
      targetId,
      meta: { role, status, previousRole: target.role, previousStatus: target.status },
      ip: clientIp(req)
    });
    res.json({ user: { id: targetId, role, status } });
  } catch (error) {
    next(error);
  }
});
adminRouter.post("/admin/users/:id/reset-password", requireAuth, requireRole("admin"), requireCsrf, async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const target = await one(`SELECT id, email, role FROM users WHERE id = ?`, [targetId]);
    if (!target) {
      throw new HttpError(404, "user_not_found", "User not found.", "\u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    if (String(target.role) === "owner" && req.user.role !== "owner") {
      throw new HttpError(403, "owner_required", "Only the owner can reset the owner password.", "\u0D13\u0D23\u0D7C \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2A\u0D41\u0D28\u0D03\u0D38\u0D1C\u0D4D\u0D1C\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D13\u0D23\u0D31\u0D3F\u0D28\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D2E\u0D47 \u0D15\u0D34\u0D3F\u0D2F\u0D42.");
    }
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (password.length < 12) {
      throw badRequest("weak_password", "Use at least 12 characters.", "\u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E\u0D24\u0D4D 12 \u0D05\u0D15\u0D4D\u0D37\u0D30\u0D19\u0D4D\u0D19\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.");
    }
    await run(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [hashPassword(password), nowIso(), targetId]);
    await revokeUserSessions(targetId);
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "admin.password_reset",
      targetType: "user",
      targetId,
      ip: clientIp(req)
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
adminRouter.get("/admin/audit", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const limit = Math.min(200, Math.max(10, toInt(req.query.limit, 50)));
    const action = str(req.query.action, 60).trim();
    const where = action ? `WHERE action LIKE ?` : "";
    const params = action ? [`%${action}%`] : [];
    const rows = await all(
      `SELECT id, actor_email, action, target_type, target_id, meta, ip, created_at FROM audit_logs ${where}
       ORDER BY created_at DESC LIMIT ${limit}`,
      params
    );
    res.json({
      logs: rows.map((r) => ({
        id: String(r.id),
        actorEmail: String(r.actor_email ?? ""),
        action: String(r.action),
        targetType: String(r.target_type ?? ""),
        targetId: r.target_id ? String(r.target_id) : null,
        meta: parseJson(r.meta, null),
        ip: String(r.ip ?? ""),
        createdAt: String(r.created_at)
      }))
    });
  } catch (error) {
    next(error);
  }
});
adminRouter.get("/admin/usage", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const days = Math.min(30, Math.max(1, toInt(req.query.days, 7)));
    const since = new Date(Date.now() - days * 864e5).toISOString();
    const rows = await all(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS requests,
              SUM(CASE WHEN ok = 1 THEN 1 ELSE 0 END) AS ok_count,
              SUM(tokens) AS tokens
       FROM api_usage WHERE created_at >= ? GROUP BY substr(created_at, 1, 10) ORDER BY day ASC`,
      [since]
    );
    const byMode = await all(
      `SELECT mode, COUNT(*) AS requests FROM api_usage WHERE created_at >= ? GROUP BY mode ORDER BY requests DESC`,
      [since]
    );
    const byUser = await all(
      `SELECT u.email, COUNT(*) AS requests FROM api_usage a JOIN users u ON u.id = a.user_id
       WHERE a.created_at >= ? GROUP BY u.email ORDER BY requests DESC LIMIT 10`,
      [since]
    );
    res.json({
      days,
      daily: rows.map((r) => ({
        day: String(r.day),
        requests: Number(r.requests ?? 0),
        ok: Number(r.ok_count ?? 0),
        tokens: Number(r.tokens ?? 0)
      })),
      byMode: byMode.map((r) => ({ mode: String(r.mode ?? "chat"), requests: Number(r.requests ?? 0) })),
      byUser: byUser.map((r) => ({ email: String(r.email), requests: Number(r.requests ?? 0) }))
    });
  } catch (error) {
    next(error);
  }
});
adminRouter.get("/admin/health", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const dbOk = await scalar(`SELECT 1`).then(() => true).catch(() => false);
    const status = await aiStatus(req.user.id);
    const settings = await aiSettings();
    res.json({
      database: { ok: dbOk, kind: DATABASE_URL ? "postgres" : "sqlite" },
      ai: { ...status, provider: settings.provider, model: settings.model },
      email: { configured: emailConfigured },
      app: { url: APP_URL, production: IS_PROD, uptimeSeconds: Math.round(process.uptime()), node: process.version }
    });
  } catch (error) {
    next(error);
  }
});
adminRouter.get("/admin/settings", requireAuth, requireRole("owner"), async (req, res, next) => {
  try {
    const rows = await all(`SELECT key, value FROM app_settings`);
    const map = {};
    for (const row of rows) map[String(row.key)] = String(row.value ?? "");
    const settings = await aiSettings();
    res.json({
      settings: {
        aiProvider: settings.provider,
        aiModel: settings.model,
        aiDailyLimit: settings.dailyLimit,
        aiTemperature: settings.temperature,
        defaultLanguage: oneOf(map.default_language, ["ml", "en", "both"], "both"),
        registrationOpen: (map.registration_open ?? "1") === "1",
        maintenanceMessage: map.maintenance_message ?? ""
      },
      keys: {
        gemini: { present: aiKeyPresent, masked: masked(process.env.GEMINI_API_KEY) },
        resend: { present: emailConfigured, masked: masked(process.env.RESEND_API_KEY) },
        sessionSecretManaged: Boolean(process.env.SESSION_SECRET),
        databaseUrlManaged: Boolean(DATABASE_URL)
      },
      ownerEmail: OWNER_EMAIL || null
    });
  } catch (error) {
    next(error);
  }
});
adminRouter.put("/admin/settings", requireAuth, requireRole("owner"), requireCsrf, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const current = await aiSettings();
    const provider = oneOf(body.aiProvider, ["gemini"], current.provider);
    const model = str(body.aiModel, 80).trim() || current.model;
    const dailyLimit = Math.min(1e3, Math.max(0, toInt(body.aiDailyLimit, current.dailyLimit)));
    const temperature = Math.min(1.5, Math.max(0, Number(body.aiTemperature ?? current.temperature)));
    const defaultLanguage = oneOf(body.defaultLanguage, ["ml", "en", "both"], "both");
    const registrationOpen = body.registrationOpen === void 0 ? true : Boolean(body.registrationOpen);
    const maintenanceMessage = str(body.maintenanceMessage, 300);
    const updates = [
      ["ai_provider", provider],
      ["ai_model", model],
      ["ai_daily_limit", String(dailyLimit)],
      ["ai_temperature", String(Number(temperature.toFixed(2)))],
      ["default_language", defaultLanguage],
      ["registration_open", registrationOpen ? "1" : "0"],
      ["maintenance_message", maintenanceMessage]
    ];
    for (const [key, value] of updates) {
      const existing = await one(`SELECT key FROM app_settings WHERE key = ?`, [key]);
      if (existing) {
        await run(`UPDATE app_settings SET value = ?, updated_at = ? WHERE key = ?`, [value, nowIso(), key]);
      } else {
        await run(`INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`, [key, value, nowIso()]);
      }
    }
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "owner.settings_updated",
      targetType: "app_settings",
      targetId: null,
      meta: { provider, model, dailyLimit },
      ip: clientIp(req)
    });
    res.json({ ok: true, settings: { aiProvider: provider, aiModel: model, aiDailyLimit: dailyLimit, aiTemperature: temperature } });
  } catch (error) {
    next(error);
  }
});
adminRouter.get("/admin/content", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const courses = await all(`SELECT id, slug, title_en, title_ml, level, published, order_index FROM courses ORDER BY order_index`);
    const lessons = await all(
      `SELECT l.id, l.slug, l.title_en, l.title_ml, l.published, c.slug AS course_slug FROM lessons l
       JOIN courses c ON c.id = l.course_id ORDER BY c.order_index, l.order_index`
    );
    const challenges = await all(
      `SELECT id, slug, title_en, category, difficulty, points, published FROM ctf_challenges ORDER BY points ASC`
    );
    res.json({
      courses: courses.map((c) => ({
        id: String(c.id),
        slug: String(c.slug),
        titleEn: String(c.title_en),
        titleMl: String(c.title_ml),
        level: String(c.level),
        published: Number(c.published) === 1
      })),
      lessons: lessons.map((l) => ({
        id: String(l.id),
        slug: String(l.slug),
        courseSlug: String(l.course_slug),
        titleEn: String(l.title_en),
        titleMl: String(l.title_ml),
        published: Number(l.published) === 1
      })),
      challenges: challenges.map((c) => ({
        id: String(c.id),
        slug: String(c.slug),
        titleEn: String(c.title_en),
        category: String(c.category),
        difficulty: String(c.difficulty),
        points: Number(c.points),
        published: Number(c.published) === 1
      }))
    });
  } catch (error) {
    next(error);
  }
});
adminRouter.patch("/admin/content/:kind/:id", requireAuth, requireRole("admin"), requireCsrf, async (req, res, next) => {
  try {
    const kind2 = oneOf(String(req.params.kind), ["course", "lesson", "challenge"], "course");
    const table = kind2 === "course" ? "courses" : kind2 === "lesson" ? "lessons" : "ctf_challenges";
    const published = req.body?.published ? 1 : 0;
    await run(`UPDATE ${table} SET published = ?, updated_at = ? WHERE id = ?`, [published, nowIso(), String(req.params.id)]);
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "admin.content_published",
      targetType: kind2,
      targetId: String(req.params.id),
      meta: { published },
      ip: clientIp(req)
    });
    res.json({ ok: true, published: Boolean(published) });
  } catch (error) {
    next(error);
  }
});
adminRouter.get("/admin/backup", requireAuth, requireRole("owner"), async (req, res, next) => {
  try {
    const tables = ["courses", "modules", "lessons", "quizzes", "questions", "ctf_challenges"];
    const data = {};
    for (const table of tables) {
      data[table] = await all(`SELECT * FROM ${table}`);
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="mj-cyber-ai-content-backup-${Date.now()}.json"`);
    res.send(safeJsonStringify({ exportedAt: nowIso(), tables: data }));
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "owner.backup_exported",
      targetType: "content",
      targetId: null,
      ip: clientIp(req)
    });
  } catch (error) {
    next(error);
  }
});
adminRouter.post("/admin/restore", requireAuth, requireRole("owner"), requireCsrf, userRateLimit({ name: "restore", limit: 3, windowMs: 6e4 }), async (req, res, next) => {
  try {
    const payload = req.body?.tables;
    if (!payload || typeof payload !== "object") {
      throw badRequest("invalid_backup", "Backup payload is invalid.", "\u0D2C\u0D3E\u0D15\u0D4D\u0D15\u0D4D\u0D05\u0D2A\u0D4D\u0D2A\u0D4D \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D05\u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D23\u0D4D.");
    }
    const counts = {};
    for (const table of ["ctf_challenges", "questions", "quizzes", "lessons", "modules", "courses"]) {
      const rows = Array.isArray(payload[table]) ? payload[table] : [];
      if (rows.length === 0) continue;
      await run(`DELETE FROM ${table}`);
      for (const row of rows.slice(0, 2e3)) {
        const keys = Object.keys(row).filter((key) => /^[a-z_]+$/.test(key));
        if (keys.length === 0) continue;
        const placeholders = keys.map(() => "?").join(", ");
        await run(
          `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${placeholders})`,
          keys.map((key) => row[key])
        );
      }
      counts[table] = rows.length;
    }
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "owner.content_restored",
      targetType: "content",
      targetId: null,
      meta: counts,
      ip: clientIp(req)
    });
    res.json({ ok: true, restored: counts });
  } catch (error) {
    next(error);
  }
});
adminRouter.post("/admin/reset-rate-limits", requireAuth, requireRole("admin"), requireCsrf, async (req, res, next) => {
  try {
    resetRateLimits();
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "admin.rate_limits_reset",
      targetType: "system",
      targetId: null,
      ip: clientIp(req)
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

// server/routes/auth.ts
import { Router as Router3 } from "express";

// server/email.ts
async function sendEmail(to, subject, html, text) {
  if (!emailConfigured()) return { sent: false, reason: "not_configured" };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [to],
        subject,
        html,
        ...text ? { text } : {}
      }),
      signal: AbortSignal.timeout(1e4)
    });
    if (!response.ok) {
      const body = await response.text();
      console.error("[email] provider rejected message", response.status, body.slice(0, 300));
      return { sent: false, reason: "provider_error" };
    }
    return { sent: true };
  } catch (error) {
    console.error("[email] delivery failed", error.message);
    return { sent: false, reason: "network_error" };
  }
}
function verificationEmail(name, link) {
  return {
    subject: "MJ CYBER AI \u2014 Verify your email / \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
    text: `Hi ${name},

Verify your MJ CYBER AI account: ${link}

This link expires in 24 hours.`,
    html: `<p>Hi ${escapeHtml(name)},</p><p>Confirm your MJ CYBER AI account by opening this link:</p><p><a href="${link}">${link}</a></p><p>This link expires in 24 hours. If you did not sign up, ignore this email.</p><hr/><p>\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 MJ CYBER AI \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D2E\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D46 \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D24\u0D41\u0D31\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D 24 \u0D2E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D42\u0D31\u0D3F\u0D28\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D02.</p>`
  };
}
function resetEmail(name, link) {
  return {
    subject: "MJ CYBER AI \u2014 Reset your password / \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2A\u0D41\u0D28\u0D03\u0D38\u0D1C\u0D4D\u0D1C\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
    text: `Hi ${name},

Reset your password: ${link}

This link expires in 2 hours.`,
    html: `<p>Hi ${escapeHtml(name)},</p><p>Reset your MJ CYBER AI password:</p><p><a href="${link}">${link}</a></p><p>This link expires in 2 hours. If you did not request this, no action is needed.</p><hr/><p>\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2A\u0D41\u0D28\u0D03\u0D38\u0D1C\u0D4D\u0D1C\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D2E\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D46 \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D 2 \u0D2E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D42\u0D31\u0D3F\u0D28\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D02.</p>`
  };
}
function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

// server/routes/auth.ts
var authRouter = Router3();
var THEMES2 = ["dark", "light"];
var LANGUAGES2 = ["ml", "en", "both"];
function appUrl(req) {
  if (APP_URL) return APP_URL;
  const proto = req.protocol || "http";
  return `${proto}://${req.get("host") ?? "localhost"}`;
}
async function loadSettings(userId) {
  const row = await one(
    `SELECT theme, language, notifications, ai_style, memory_enabled, save_history FROM user_settings WHERE user_id = ?`,
    [userId]
  );
  return {
    theme: oneOf(row?.theme, THEMES2, "dark"),
    language: oneOf(row?.language, LANGUAGES2, "both"),
    notifications: row ? Number(row.notifications) === 1 : true,
    aiStyle: str(row?.ai_style, 20) || "balanced",
    memoryEnabled: row ? Number(row.memory_enabled) === 1 : true,
    saveHistory: row ? Number(row.save_history) === 1 : true
  };
}
async function loadProfile(userId) {
  const row = await one(
    `SELECT bio, skill_level, goal, country FROM profiles WHERE user_id = ?`,
    [userId]
  );
  return {
    bio: str(row?.bio, 500),
    skillLevel: str(row?.skill_level, 40) || "beginner",
    goal: str(row?.goal, 200),
    country: str(row?.country, 80)
  };
}
authRouter.post(
  "/auth/register",
  rateLimit({ name: "register", limit: 8, windowMs: 10 * 6e4 }),
  async (req, res, next) => {
    try {
      const email = assertEmail(req.body?.email);
      const password = assertPassword(req.body?.password);
      const name = str(req.body?.name, 80).trim() || email.split("@")[0];
      const existing = await one(`SELECT id FROM users WHERE email = ?`, [email]);
      if (existing) {
        throw new HttpError(
          409,
          "email_taken",
          "An account already exists for this email. Try signing in instead.",
          "\u0D08 \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D32\u0D3F\u0D7D \u0D12\u0D30\u0D41 \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D07\u0D24\u0D3F\u0D28\u0D15\u0D02 \u0D09\u0D23\u0D4D\u0D1F\u0D4D. \u0D38\u0D48\u0D7B \u0D07\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
        );
      }
      const total = await scalar(`SELECT COUNT(*) AS c FROM users`);
      const role = total === 0 || OWNER_EMAIL && email === OWNER_EMAIL ? "owner" : "user";
      const id = uid();
      const now = nowIso();
      await run(
        `INSERT INTO users (id, email, password_hash, name, role, status, email_verified, created_at, updated_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, 'active', 0, ?, ?, NULL)`,
        [id, email, hashPassword(password), name, role, now, now]
      );
      await backfillUserRows(id);
      const token = await issueEmailToken(id, "verify");
      const link = `${appUrl(req)}/verify-email?token=${encodeURIComponent(token)}`;
      const mail = await sendEmail(email, "Verify your MJ CYBER AI account", verificationEmail(name, link).html);
      const user = await one(`SELECT * FROM users WHERE id = ?`, [id]);
      if (!user) throw new HttpError(500, "create_failed", "Account creation failed.", "\u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
      if (!mail.sent) {
        await run(`UPDATE users SET email_verified = 0 WHERE id = ?`, [id]);
      }
      const csrfToken = await createSession(id, req, res);
      await audit({
        actorId: id,
        actorEmail: email,
        action: "auth.register",
        targetType: "user",
        targetId: id,
        meta: { role, verificationEmail: mail.sent ? "sent" : mail.reason },
        ip: clientIp(req)
      });
      res.status(201).json({
        user: publicUser({
          id,
          email,
          name,
          role,
          status: "active",
          emailVerified: false,
          createdAt: now
        }),
        csrfToken,
        verification: mail.sent ? "sent" : "unavailable",
        noteEn: mail.sent ? "Check your inbox for the verification link." : "Email delivery is not configured on this deployment, so the verification link could not be sent. Your account works now; an owner can enable email in Settings.",
        noteMl: mail.sent ? "\u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D23 \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D3F\u0D28\u0D3E\u0D2F\u0D3F \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D07\u0D7B\u0D2C\u0D4B\u0D15\u0D4D\u0D38\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." : "\u0D08 \u0D21\u0D3F\u0D2A\u0D4D\u0D32\u0D4B\u0D2F\u0D4D\u200C\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D3F\u0D7D \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D7D \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D23 \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D2F\u0D3F\u0D32\u0D4D\u0D32. \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D07\u0D2A\u0D4D\u0D2A\u0D4B\u0D7E \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02."
      });
    } catch (error) {
      next(error);
    }
  }
);
authRouter.post(
  "/auth/login",
  rateLimit({ name: "login", limit: 12, windowMs: 5 * 6e4 }),
  async (req, res, next) => {
    try {
      const email = assertEmail(req.body?.email);
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const row = await one(
        `SELECT id, email, password_hash, name, role, status, email_verified, created_at FROM users WHERE email = ?`,
        [email]
      );
      const generic = new HttpError(
        401,
        "invalid_credentials",
        "Email or password is incorrect.",
        "\u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D32\u0D4B \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4B \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D23\u0D4D."
      );
      if (!row) {
        throw generic;
      }
      if (!verifyPassword(password, String(row.password_hash))) {
        await audit({
          actorId: String(row.id),
          actorEmail: email,
          action: "auth.login_failed",
          targetType: "user",
          targetId: String(row.id),
          ip: clientIp(req)
        });
        throw generic;
      }
      if (String(row.status) === "suspended") {
        throw new HttpError(
          403,
          "account_suspended",
          "This account is suspended. Contact an administrator.",
          "\u0D08 \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D38\u0D38\u0D4D\u0D2A\u0D46\u0D7B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D28\u0D3F\u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D47\u0D31\u0D4D\u0D31\u0D31\u0D46 \u0D2C\u0D28\u0D4D\u0D27\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D15."
        );
      }
      const csrfToken = await createSession(String(row.id), req, res);
      await run(`UPDATE users SET last_login_at = ? WHERE id = ?`, [nowIso(), row.id]);
      await audit({
        actorId: String(row.id),
        actorEmail: email,
        action: "auth.login",
        targetType: "user",
        targetId: String(row.id),
        ip: clientIp(req)
      });
      res.json({
        user: publicUser({
          id: String(row.id),
          email: String(row.email),
          name: String(row.name),
          role: row.role,
          status: String(row.status),
          emailVerified: Number(row.email_verified) === 1,
          createdAt: String(row.created_at)
        }),
        csrfToken,
        settings: await loadSettings(String(row.id))
      });
    } catch (error) {
      next(error);
    }
  }
);
authRouter.post("/auth/logout", async (req, res, next) => {
  try {
    const raw = req.cookies?.[SESSION_COOKIE];
    if (raw) {
      await run(`UPDATE sessions SET revoked_at = ? WHERE id = ?`, [nowIso(), tokenHash(raw)]);
    }
    clearSessionCookies(req, res);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
authRouter.get("/auth/me", requireAuth, async (req, res, next) => {
  try {
    res.json({
      user: publicUser(req.user),
      settings: await loadSettings(req.user.id),
      profile: await loadProfile(req.user.id),
      csrfCookie: CSRF_COOKIE,
      sessionDays: SESSION_TTL_DAYS
    });
  } catch (error) {
    next(error);
  }
});
authRouter.post("/auth/change-password", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const current = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
    const next_ = assertPassword(req.body?.newPassword);
    const row = await one(`SELECT password_hash FROM users WHERE id = ?`, [req.user.id]);
    if (!row || !verifyPassword(current, row.password_hash)) {
      throw badRequest("wrong_password", "Your current password is incorrect.", "\u0D28\u0D3F\u0D32\u0D35\u0D3F\u0D32\u0D46 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D23\u0D4D.");
    }
    await run(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [hashPassword(next_), nowIso(), req.user.id]);
    await run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ?`, [nowIso(), req.user.id]);
    const csrfToken = await createSession(req.user.id, req, res);
    await audit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "auth.password_changed",
      targetType: "user",
      targetId: req.user.id,
      ip: clientIp(req)
    });
    res.json({ ok: true, csrfToken });
  } catch (error) {
    next(error);
  }
});
authRouter.post(
  "/auth/forgot-password",
  rateLimit({ name: "forgot", limit: 6, windowMs: 15 * 6e4 }),
  async (req, res, next) => {
    try {
      const email = str(req.body?.email, 200).trim().toLowerCase();
      const row = email ? await one(`SELECT id, name FROM users WHERE email = ?`, [email]) : null;
      let delivered = false;
      if (row) {
        const token = await issueEmailToken(row.id, "reset");
        const link = `${appUrl(req)}/reset-password?token=${encodeURIComponent(token)}`;
        const mail = await sendEmail(email, "Reset your MJ CYBER AI password", resetEmail(row.name || "there", link).html);
        delivered = mail.sent;
        await audit({
          actorId: row.id,
          actorEmail: email,
          action: "auth.password_reset_requested",
          targetType: "user",
          targetId: row.id,
          meta: { delivered },
          ip: clientIp(req)
        });
      }
      res.json({
        ok: true,
        delivered,
        noteEn: delivered ? "If that email has an account, a reset link is on its way." : "If that email has an account, a reset link would be sent. Email delivery is not configured on this deployment, so ask an administrator to reset the password from the admin dashboard.",
        noteMl: delivered ? "\u0D06 \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D32\u0D3F\u0D28\u0D4D \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D09\u0D23\u0D4D\u0D1F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D31\u0D40\u0D38\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D05\u0D2F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D23\u0D4D\u0D1F\u0D4D." : "\u0D06 \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D32\u0D3F\u0D28\u0D4D \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D09\u0D23\u0D4D\u0D1F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D31\u0D40\u0D38\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D02. \u0D08 \u0D21\u0D3F\u0D2A\u0D4D\u0D32\u0D4B\u0D2F\u0D4D\u200C\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D3F\u0D7D \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D28\u0D3F\u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D47\u0D31\u0D4D\u0D31\u0D31\u0D3F\u0D28\u0D4B\u0D1F\u0D4D \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D31\u0D40\u0D38\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D15."
      });
    } catch (error) {
      next(error);
    }
  }
);
authRouter.post("/auth/reset-password", rateLimit({ name: "reset", limit: 10, windowMs: 15 * 6e4 }), async (req, res, next) => {
  try {
    const token = str(req.body?.token, 200);
    const password = assertPassword(req.body?.password);
    const consumed = await consumeEmailToken(token, "reset");
    if (!consumed) {
      throw badRequest(
        "invalid_token",
        "This reset link is invalid or has expired. Request a new one.",
        "\u0D08 \u0D31\u0D40\u0D38\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D05\u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D23\u0D4D \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D41. \u0D2A\u0D41\u0D24\u0D3F\u0D2F\u0D24\u0D4D \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
      );
    }
    await run(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [
      hashPassword(password),
      nowIso(),
      consumed.userId
    ]);
    await run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ?`, [nowIso(), consumed.userId]);
    await audit({
      actorId: consumed.userId,
      actorEmail: "",
      action: "auth.password_reset",
      targetType: "user",
      targetId: consumed.userId,
      ip: clientIp(req)
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
authRouter.post("/auth/verify-email", async (req, res, next) => {
  try {
    const token = str(req.body?.token, 200);
    const consumed = await consumeEmailToken(token, "verify");
    if (!consumed) {
      throw badRequest(
        "invalid_token",
        "This verification link is invalid or has expired.",
        "\u0D08 \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D23 \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D05\u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D23\u0D4D \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D41."
      );
    }
    await run(`UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?`, [nowIso(), consumed.userId]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
authRouter.post("/auth/resend-verification", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    if (req.user.emailVerified) {
      res.json({ ok: true, alreadyVerified: true });
      return;
    }
    const token = await issueEmailToken(req.user.id, "verify");
    const link = `${appUrl(req)}/verify-email?token=${encodeURIComponent(token)}`;
    const mail = await sendEmail(
      req.user.email,
      "Verify your MJ CYBER AI account",
      verificationEmail(req.user.name, link).html
    );
    res.json({
      ok: true,
      delivered: mail.sent,
      noteEn: mail.sent ? "Verification email sent." : "Email delivery is not configured on this deployment.",
      noteMl: mail.sent ? "\u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D23 \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D05\u0D2F\u0D1A\u0D4D\u0D1A\u0D41." : "\u0D08 \u0D21\u0D3F\u0D2A\u0D4D\u0D32\u0D4B\u0D2F\u0D4D\u200C\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D3F\u0D7D \u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D7D \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32."
    });
  } catch (error) {
    next(error);
  }
});

// server/routes/chat.ts
import { Router as Router4 } from "express";
var chatRouter = Router4();
var MODES = ["assistant", "termux", "linux", "networking", "hacking", "web", "python", "review"];
var LANGUAGES3 = ["ml", "en", "both"];
var STYLES2 = ["balanced", "concise", "detailed", "beginner"];
function parseAttachments(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const out = [];
  let total = 0;
  for (const item of list.slice(0, 4)) {
    if (!item || typeof item !== "object") continue;
    const record = item;
    const kind2 = record.kind === "image" ? "image" : "text";
    const name = str(record.name, 120).trim() || (kind2 === "image" ? "screenshot" : "attachment.txt");
    const mimeType = str(record.mimeType, 100).trim() || (kind2 === "image" ? "image/png" : "text/plain");
    if (kind2 === "image") {
      const dataUrl = typeof record.dataUrl === "string" ? record.dataUrl : "";
      if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
        throw badRequest(
          "invalid_image",
          "Images must be PNG, JPEG, WEBP or GIF uploads.",
          "\u0D1A\u0D3F\u0D24\u0D4D\u0D30\u0D19\u0D4D\u0D19\u0D7E PNG, JPEG, WEBP \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D GIF \u0D06\u0D2F\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02."
        );
      }
      if (dataUrl.length > 16e5) {
        throw badRequest("image_too_large", "Image is too large (max 1.2 MB).", "\u0D1A\u0D3F\u0D24\u0D4D\u0D30\u0D02 \u0D35\u0D33\u0D30\u0D46 \u0D35\u0D32\u0D41\u0D24\u0D3E\u0D23\u0D4D (\u0D2A\u0D30\u0D2E\u0D3E\u0D35\u0D27\u0D3F 1.2 MB).");
      }
      total += dataUrl.length;
      out.push({ name, mimeType, kind: kind2, dataUrl });
    } else {
      const text = str(record.text, 12e4);
      total += text.length;
      if (text.trim().length === 0) continue;
      out.push({ name, mimeType, kind: kind2, text });
    }
  }
  if (total > MAX_UPLOAD_BYTES) {
    throw badRequest(
      "attachments_too_large",
      "Attachments are too large. Keep the total under 2 MB.",
      "\u0D05\u0D31\u0D4D\u0D31\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D35\u0D33\u0D30\u0D46 \u0D35\u0D32\u0D41\u0D24\u0D3E\u0D23\u0D4D. \u0D06\u0D15\u0D46 2 MB-\u0D2F\u0D3F\u0D7D \u0D24\u0D3E\u0D34\u0D46\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15."
    );
  }
  return out;
}
function storedAttachments(attachments) {
  return JSON.stringify(
    attachments.map((a) => ({
      name: a.name,
      mimeType: a.mimeType,
      kind: a.kind,
      chars: a.kind === "text" ? (a.text ?? "").length : void 0,
      dataUrl: a.kind === "image" ? a.dataUrl : void 0,
      text: a.kind === "text" ? a.text : void 0
    }))
  );
}
function publicMessage(row) {
  const attachments = parseJson(row.attachments, []).map((a) => ({
    name: a.name,
    mimeType: a.mimeType,
    kind: a.kind,
    chars: a.kind === "text" ? (a.text ?? "").length : void 0,
    dataUrl: a.kind === "image" ? a.dataUrl : void 0,
    text: a.kind === "text" ? a.text : void 0
  }));
  return {
    id: row.id,
    role: row.role === "assistant" ? "assistant" : "user",
    content: row.content,
    model: row.model,
    isDemo: Number(row.is_demo) === 1,
    attachments,
    createdAt: row.created_at
  };
}
async function userSettings(userId) {
  const row = await one(
    `SELECT language, ai_style, memory_enabled, save_history FROM user_settings WHERE user_id = ?`,
    [userId]
  );
  return {
    language: oneOf(row?.language, LANGUAGES3, "both"),
    style: oneOf(row?.ai_style, STYLES2, "balanced"),
    memoryEnabled: row ? Number(row.memory_enabled) === 1 : true,
    saveHistory: row ? Number(row.save_history) === 1 : true
  };
}
async function memoryFacts(userId, enabled) {
  if (!enabled) return [];
  const rows = await all(
    `SELECT fact FROM user_memory WHERE user_id = ? ORDER BY created_at DESC LIMIT 12`,
    [userId]
  );
  return rows.map((r) => r.fact);
}
async function ownedConversation(userId, conversationId) {
  const row = await one(
    `SELECT id, title, mode, model, pinned, archived, created_at, updated_at
     FROM conversations WHERE id = ? AND user_id = ?`,
    [conversationId, userId]
  );
  if (!row) {
    throw new HttpError(404, "not_found", "Conversation not found.", "\u0D38\u0D02\u0D2D\u0D3E\u0D37\u0D23\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
  }
  return {
    id: String(row.id),
    title: String(row.title),
    mode: String(row.mode),
    model: String(row.model),
    pinned: Number(row.pinned) === 1,
    archived: Number(row.archived) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}
function titleFromMessage(message) {
  const cleaned = message.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New chat";
  return cleaned.length > 70 ? `${cleaned.slice(0, 70)}\u2026` : cleaned;
}
chatRouter.get("/ai/status", requireAuth, async (req, res, next) => {
  try {
    const status = await aiStatus(req.user.id);
    const settings = await userSettings(req.user.id);
    res.json({ ...status, language: settings.language, style: settings.style });
  } catch (error) {
    next(error);
  }
});
chatRouter.get("/conversations", requireAuth, async (req, res, next) => {
  try {
    const includeArchived = req.query.archived === "1";
    const rows = await all(
      `SELECT c.id, c.title, c.mode, c.model, c.pinned, c.archived, c.created_at, c.updated_at,
              (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
              (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
       FROM conversations c
       WHERE c.user_id = ? ${includeArchived ? "" : "AND c.archived = 0"}
       ORDER BY c.pinned DESC, c.updated_at DESC
       LIMIT 200`,
      [req.user.id]
    );
    res.json({
      conversations: rows.map((row) => ({
        id: String(row.id),
        title: String(row.title),
        mode: String(row.mode),
        model: String(row.model),
        pinned: Number(row.pinned) === 1,
        archived: Number(row.archived) === 1,
        messageCount: Number(row.message_count ?? 0),
        preview: str(row.last_message, 120),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at)
      }))
    });
  } catch (error) {
    next(error);
  }
});
chatRouter.post("/conversations", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const title = str(req.body?.title, 120).trim() || "New chat";
    const mode = oneOf(req.body?.mode, MODES, "assistant");
    const id = uid();
    const now = nowIso();
    await run(
      `INSERT INTO conversations (id, user_id, title, mode, model, pinned, archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, '', 0, 0, ?, ?)`,
      [id, req.user.id, title, mode, now, now]
    );
    res.status(201).json({ conversation: await ownedConversation(req.user.id, id) });
  } catch (error) {
    next(error);
  }
});
chatRouter.get("/conversations/:id", requireAuth, async (req, res, next) => {
  try {
    const conversation = await ownedConversation(req.user.id, String(req.params.id));
    const messages = await all(
      `SELECT id, conversation_id, role, content, attachments, model, is_demo, created_at
       FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC LIMIT 500`,
      [conversation.id]
    );
    res.json({ conversation, messages: messages.map(publicMessage) });
  } catch (error) {
    next(error);
  }
});
chatRouter.patch("/conversations/:id", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const conversation = await ownedConversation(req.user.id, String(req.params.id));
    const updates = [];
    const params = [];
    if (req.body?.title !== void 0) {
      const title = str(req.body.title, 120).trim();
      if (!title) throw badRequest("title_required", "Enter a title.", "\u0D12\u0D30\u0D41 \u0D36\u0D40\u0D7C\u0D37\u0D15\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D15.");
      updates.push("title = ?");
      params.push(title);
    }
    if (req.body?.pinned !== void 0) {
      updates.push("pinned = ?");
      params.push(toBoolInt(req.body.pinned));
    }
    if (req.body?.archived !== void 0) {
      updates.push("archived = ?");
      params.push(toBoolInt(req.body.archived));
    }
    if (updates.length === 0) {
      res.json({ conversation });
      return;
    }
    updates.push("updated_at = ?");
    params.push(nowIso(), conversation.id, req.user.id);
    await run(`UPDATE conversations SET ${updates.join(", ")} WHERE id = ? AND user_id = ?`, params);
    res.json({ conversation: await ownedConversation(req.user.id, conversation.id) });
  } catch (error) {
    next(error);
  }
});
chatRouter.delete("/conversations/:id", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const conversation = await ownedConversation(req.user.id, String(req.params.id));
    await run(`DELETE FROM messages WHERE conversation_id = ? AND user_id = ?`, [conversation.id, req.user.id]);
    await run(`DELETE FROM conversations WHERE id = ? AND user_id = ?`, [conversation.id, req.user.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
chatRouter.delete("/conversations/:id/messages", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const conversation = await ownedConversation(req.user.id, String(req.params.id));
    await run(`DELETE FROM messages WHERE conversation_id = ? AND user_id = ?`, [conversation.id, req.user.id]);
    await run(`UPDATE conversations SET title = 'New chat', updated_at = ? WHERE id = ?`, [nowIso(), conversation.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
chatRouter.post(
  "/chat",
  requireAuth,
  requireCsrf,
  userRateLimit({ name: "chat", limit: 20, windowMs: 6e4 }),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const regenerate = req.body?.regenerate === true;
      const settings = await userSettings(userId);
      const language = oneOf(req.body?.language, LANGUAGES3, settings.language);
      const style = oneOf(req.body?.style, STYLES2, settings.style);
      const mode = oneOf(req.body?.mode, MODES, "assistant");
      const incoming = str(req.body?.message, 8e3);
      const attachments = parseAttachments(req.body?.attachments);
      if (!regenerate && incoming.trim().length === 0 && attachments.length === 0) {
        throw badRequest("message_required", "Type a question first.", "\u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D12\u0D30\u0D41 \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D02 \u0D1F\u0D48\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.");
      }
      const requestedId = str(req.body?.conversationId, 64);
      let conversationId = requestedId;
      if (conversationId) {
        await ownedConversation(userId, conversationId);
      } else {
        conversationId = uid();
        const now = nowIso();
        await run(
          `INSERT INTO conversations (id, user_id, title, mode, model, pinned, archived, created_at, updated_at)
           VALUES (?, ?, ?, ?, '', 0, 0, ?, ?)`,
          [conversationId, userId, titleFromMessage(incoming), mode, now, now]
        );
      }
      if (regenerate) {
        const last = await one(
          `SELECT id, conversation_id, role, content, attachments, model, is_demo, created_at
           FROM messages WHERE conversation_id = ? AND user_id = ?
           ORDER BY created_at DESC, rowid DESC LIMIT 1`,
          [conversationId, userId]
        );
        if (last && last.role === "assistant") {
          await run(`DELETE FROM messages WHERE id = ?`, [last.id]);
        }
      }
      const historyRows = await all(
        `SELECT id, conversation_id, role, content, attachments, model, is_demo, created_at
         FROM messages WHERE conversation_id = ? AND user_id = ?
         ORDER BY created_at DESC, rowid DESC LIMIT 24`,
        [conversationId, userId]
      );
      const history = historyRows.reverse();
      const lastUser = [...history].reverse().find((m) => m.role === "user");
      if (!lastUser) {
        throw badRequest(
          "nothing_to_regenerate",
          "There is no question in this conversation to answer.",
          "\u0D08 \u0D38\u0D02\u0D2D\u0D3E\u0D37\u0D23\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D2E\u0D31\u0D41\u0D2A\u0D1F\u0D3F \u0D28\u0D7D\u0D15\u0D3E\u0D7B \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D2E\u0D3F\u0D32\u0D4D\u0D32."
        );
      }
      let userMessageId = null;
      if (!regenerate) {
        userMessageId = uid();
        await run(
          `INSERT INTO messages (id, conversation_id, user_id, role, content, attachments, model, tokens, is_demo, created_at)
           VALUES (?, ?, ?, 'user', ?, ?, '', 0, 0, ?)`,
          [userMessageId, conversationId, userId, incoming, storedAttachments(attachments), nowIso()]
        );
        await run(`UPDATE conversations SET updated_at = ?, mode = ? WHERE id = ?`, [nowIso(), mode, conversationId]);
      }
      const screenSource = [incoming, ...attachments.map((a) => a.kind === "text" ? a.text ?? "" : a.name)].join("\n");
      const screen = screenPrompt(screenSource);
      res.status(200);
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();
      const send = (event) => {
        if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}

`);
      };
      const heartbeat = setInterval(() => {
        if (!res.writableEnded) res.write(": keep-alive\n\n");
      }, 15e3);
      heartbeat.unref?.();
      const assistantMessageId = uid();
      const status = await aiStatus(userId);
      const memory = await memoryFacts(userId, settings.memoryEnabled);
      send({
        type: "meta",
        conversationId,
        userMessageId,
        assistantMessageId,
        model: status.model,
        demo: status.demoMode,
        remaining: status.remaining
      });
      const controller = new AbortController();
      req.on("close", () => controller.abort());
      const finish = async (content, model, demo, statusText, tokens) => {
        const text = content.trim();
        if (text.length > 0 && settings.saveHistory) {
          await run(
            `INSERT INTO messages (id, conversation_id, user_id, role, content, attachments, model, tokens, is_demo, created_at)
             VALUES (?, ?, ?, 'assistant', ?, '[]', ?, ?, ?, ?)`,
            [assistantMessageId, conversationId, userId, text, model, tokens, demo ? 1 : 0, nowIso()]
          );
          await run(`UPDATE conversations SET updated_at = ?, model = ? WHERE id = ?`, [nowIso(), model, conversationId]);
          const count = await one(`SELECT COUNT(*) AS c FROM messages WHERE conversation_id = ?`, [conversationId]);
          if (count && Number(count.c) <= 2) {
            await run(`UPDATE conversations SET title = ? WHERE id = ? AND title IN ('New chat', '')`, [
              titleFromMessage(text || incoming),
              conversationId
            ]);
          }
        }
        send({ type: "done", messageId: text.length > 0 ? assistantMessageId : null, model, demo, status: statusText, tokens });
        clearInterval(heartbeat);
        res.end();
      };
      if (!screen.allowed) {
        const refusal = language === "ml" ? `## \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D2E\u0D3E\u0D7C\u0D17\u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D02

${screen.redirectMl}` : language === "en" ? `## Safety guidance

${screen.redirectEn}` : `## Safety guidance

${screen.redirectEn}

---

## \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D2E\u0D3E\u0D7C\u0D17\u0D28\u0D3F\u0D7C\u0D26\u0D4D\u0D26\u0D47\u0D36\u0D02

${screen.redirectMl}`;
        send({ type: "delta", text: refusal });
        await logUsage({
          userId,
          provider: "guard",
          model: "safety-guard",
          kind: "chat",
          promptTokens: 0,
          outputTokens: 0,
          latencyMs: 0,
          status: "blocked"
        });
        await finish(refusal, "safety-guard", true, "blocked", 0);
        return;
      }
      if (!status.demoMode && status.remaining <= 0) {
        const messageEn = `Daily AI limit reached (${status.dailyLimit} requests). Learning content, labs and the toolkit still work; the limit resets at 00:00 UTC or can be raised by an owner in Settings \u2192 AI.`;
        const messageMl = `\u0D26\u0D48\u0D28\u0D02\u0D26\u0D3F\u0D28 AI \u0D2A\u0D30\u0D3F\u0D27\u0D3F \u0D15\u0D34\u0D3F\u0D1E\u0D4D\u0D1E\u0D41 (${status.dailyLimit} \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E). \u0D2A\u0D20\u0D28 \u0D09\u0D33\u0D4D\u0D33\u0D1F\u0D15\u0D4D\u0D15\u0D02, \u0D32\u0D3E\u0D2C\u0D41\u0D15\u0D7E, \u0D1F\u0D42\u0D7E\u0D15\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D07\u0D2A\u0D4D\u0D2A\u0D4B\u0D34\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02; \u0D2A\u0D30\u0D3F\u0D27\u0D3F 00:00 UTC-\u0D2F\u0D3F\u0D7D \u0D2A\u0D41\u0D24\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D02.`;
        send({ type: "error", code: "limit_reached", messageEn, messageMl });
        clearInterval(heartbeat);
        res.end();
        return;
      }
      const turns = history.filter((m) => m.role === "user" || m.role === "assistant").map((m) => {
        if (m.role === "user") {
          const parts = [m.content];
          const files = parseJson(m.attachments, []);
          for (const file of files) {
            if (file.kind === "text" && file.text) {
              parts.push(`

--- Attached file: ${file.name} ---
${file.text.slice(0, 6e4)}`);
            }
          }
          return { role: "user", content: parts.join("") };
        }
        return { role: "assistant", content: m.content };
      });
      const images = parseJson(lastUser.attachments, []).filter((a) => a.kind === "image" && a.dataUrl).map((a) => ({ mimeType: a.mimeType, dataUrl: a.dataUrl }));
      let produced = "";
      const started = Date.now();
      let finalModel = status.model;
      let finalDemo = status.demoMode;
      let finalStatus = "ok";
      try {
        for await (const event of generateReply({
          turns,
          language,
          style,
          memory,
          mode,
          model: status.model,
          temperature: 0.6,
          signal: controller.signal,
          images
        })) {
          const evt = event;
          void evt.images;
          if (event.type === "delta") {
            produced += event.text;
            send({ type: "delta", text: event.text });
          } else if (event.type === "done") {
            finalModel = event.model;
            finalDemo = event.demo;
            finalStatus = event.status;
          } else if (event.type === "error") {
            finalStatus = "error";
            send({ type: "error", code: "provider_error", messageEn: event.messageEn, messageMl: event.messageMl });
          }
        }
      } finally {
        await logUsage({
          userId,
          provider: finalDemo ? "demo" : "gemini",
          model: finalModel,
          kind: "chat",
          promptTokens: turns.reduce((sum, t) => sum + Math.ceil(t.content.length / 4), 0),
          outputTokens: Math.ceil(produced.length / 4),
          latencyMs: Date.now() - started,
          status: finalStatus
        });
      }
      if (produced.trim().length === 0 && finalStatus === "error") {
        clearInterval(heartbeat);
        res.end();
        return;
      }
      await finish(produced, finalModel, finalDemo, finalStatus, Math.ceil(produced.length / 4));
    } catch (error) {
      if (res.headersSent) {
        try {
          res.write(
            `data: ${JSON.stringify({
              type: "error",
              code: "server_error",
              messageEn: "The reply stopped unexpectedly. Please retry.",
              messageMl: "\u0D2E\u0D31\u0D41\u0D2A\u0D1F\u0D3F \u0D05\u0D2A\u0D4D\u0D30\u0D24\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D28\u0D3F\u0D32\u0D1A\u0D4D\u0D1A\u0D41. \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
            })}

`
          );
          res.end();
        } catch {
        }
        return;
      }
      next(error);
    }
  }
);
chatRouter.get("/usage/summary", requireAuth, async (req, res, next) => {
  try {
    const days = toInt(req.query.days, 7, 1, 30);
    const rows = await all(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS requests, SUM(output_tokens) AS output_tokens
       FROM api_usage WHERE user_id = ? GROUP BY substr(created_at, 1, 10)
       ORDER BY day DESC LIMIT ?`,
      [req.user.id, days]
    );
    res.json({
      days: rows.map((r) => ({ day: String(r.day), requests: Number(r.requests ?? 0), outputTokens: Number(r.output_tokens ?? 0) })).reverse()
    });
  } catch (error) {
    next(error);
  }
});

// server/routes/learning.ts
import { Router as Router5 } from "express";

// server/content/labs.ts
var LABS = [
  {
    key: "tcp-handshake",
    titleEn: "TCP three-way handshake",
    titleMl: "TCP \u0D24\u0D4D\u0D30\u0D40-\u0D35\u0D47 \u0D39\u0D3E\u0D7B\u0D21\u0D4D\u0D37\u0D47\u0D15\u0D4D\u0D15\u0D4D",
    summaryEn: "Step through SYN, SYN-ACK and ACK, and see what a blocked port looks like.",
    summaryMl: "SYN, SYN-ACK, ACK \u0D18\u0D1F\u0D4D\u0D1F\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D32\u0D42\u0D1F\u0D46 \u0D15\u0D1F\u0D28\u0D4D\u0D28\u0D41\u0D2A\u0D4B\u0D15\u0D41\u0D15, \u0D24\u0D1F\u0D1E\u0D4D\u0D1E \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D15\u0D3E\u0D23\u0D3E\u0D2E\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D2E\u0D28\u0D38\u0D4D\u0D38\u0D3F\u0D32\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    icon: "network",
    steps: [
      {
        titleEn: "Client sends SYN",
        titleMl: "\u0D15\u0D4D\u0D32\u0D2F\u0D28\u0D4D\u0D31\u0D4D SYN \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41",
        detailEn: "The client picks a random source port and sends a SYN with its initial sequence number (ISN). Nothing is connected yet \u2014 this is only a request to open a conversation.",
        detailMl: "\u0D15\u0D4D\u0D32\u0D2F\u0D28\u0D4D\u0D31\u0D4D \u0D31\u0D3E\u0D7B\u0D21\u0D02 \u0D38\u0D4B\u0D34\u0D4D\u0D38\u0D4D \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D24\u0D3F\u0D30\u0D1E\u0D4D\u0D1E\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D4D \u0D05\u0D24\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D2A\u0D4D\u0D30\u0D3E\u0D30\u0D02\u0D2D \u0D38\u0D40\u0D15\u0D4D\u0D35\u0D7B\u0D38\u0D4D \u0D28\u0D2E\u0D4D\u0D2A\u0D7C (ISN) \u0D38\u0D39\u0D3F\u0D24\u0D02 SYN \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D07\u0D2A\u0D4D\u0D2A\u0D4B\u0D7E \u0D2C\u0D28\u0D4D\u0D27\u0D02 \u0D07\u0D32\u0D4D\u0D32 \u2014 \u0D38\u0D02\u0D2D\u0D3E\u0D37\u0D23\u0D02 \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D3E\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02."
      },
      {
        titleEn: "Server replies SYN-ACK",
        titleMl: "\u0D38\u0D46\u0D7C\u0D35\u0D7C SYN-ACK \u0D2E\u0D31\u0D41\u0D2A\u0D1F\u0D3F \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41",
        detailEn: "If the port is open and the server accepts connections, it acknowledges the client ISN and sends its own. A closed port answers with RST instead.",
        detailMl: "\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D2F\u0D41\u0D02 \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D15\u0D23\u0D15\u0D4D\u0D37\u0D7B \u0D38\u0D4D\u0D35\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D2F\u0D41\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3E\u0D7D \u0D15\u0D4D\u0D32\u0D2F\u0D28\u0D4D\u0D31\u0D4D ISN \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 ISN \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D05\u0D1F\u0D1A\u0D4D\u0D1A \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D2A\u0D15\u0D30\u0D02 RST \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
      },
      {
        titleEn: "Client sends ACK",
        titleMl: "\u0D15\u0D4D\u0D32\u0D2F\u0D28\u0D4D\u0D31\u0D4D ACK \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41",
        detailEn: "The connection is established and data can flow. A firewall that silently drops the SYN produces a timeout instead of an RST \u2014 useful to know when troubleshooting.",
        detailMl: "\u0D15\u0D23\u0D15\u0D4D\u0D37\u0D7B \u0D38\u0D4D\u0D25\u0D3E\u0D2A\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D15\u0D48\u0D2E\u0D3E\u0D31\u0D3E\u0D02. SYN \u0D28\u0D3F\u0D36\u0D4D\u0D36\u0D2C\u0D4D\u0D26\u0D2E\u0D3E\u0D2F\u0D3F \u0D21\u0D4D\u0D30\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28 \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E RST-\u0D28\u0D4D \u0D2A\u0D15\u0D30\u0D02 \u0D1F\u0D48\u0D02\u0D14\u0D1F\u0D4D\u0D1F\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41 \u2014 \u0D1F\u0D4D\u0D30\u0D2C\u0D3F\u0D7E\u0D37\u0D42\u0D1F\u0D4D\u0D1F\u0D3F\u0D02\u0D17\u0D3F\u0D7D \u0D07\u0D24\u0D4D \u0D05\u0D31\u0D3F\u0D2F\u0D47\u0D23\u0D4D\u0D1F\u0D24\u0D3E\u0D23\u0D4D."
      }
    ],
    checks: [
      {
        promptEn: 'A scan reports "filtered" for port 443. What did the firewall most likely do?',
        promptMl: '\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D 443 "filtered" \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D38\u0D4D\u0D15\u0D3E\u0D7B \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D0E\u0D28\u0D4D\u0D24\u0D3E\u0D23\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D24\u0D4D?',
        optionsEn: ["Sent RST", "Silently dropped the SYN", "Sent SYN-ACK", "Closed the application"],
        optionsMl: ["RST \u0D05\u0D2F\u0D1A\u0D4D\u0D1A\u0D41", "SYN \u0D28\u0D3F\u0D36\u0D4D\u0D36\u0D2C\u0D4D\u0D26\u0D2E\u0D3E\u0D2F\u0D3F \u0D21\u0D4D\u0D30\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D41", "SYN-ACK \u0D05\u0D2F\u0D1A\u0D4D\u0D1A\u0D41", "\u0D06\u0D2A\u0D4D\u0D2A\u0D4D \u0D05\u0D1F\u0D1A\u0D4D\u0D1A\u0D41"],
        correctIndex: 1,
        explanationEn: '"Filtered" usually means no response arrived, so the packet was dropped.',
        explanationMl: '"Filtered" \u0D0E\u0D28\u0D4D\u0D28\u0D3E\u0D7D \u0D2E\u0D31\u0D41\u0D2A\u0D1F\u0D3F \u0D32\u0D2D\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D32\u0D4D\u0D32, \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D21\u0D4D\u0D30\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D41.'
      },
      {
        promptEn: "Which handshake step proves the server is listening on that port?",
        promptMl: "\u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D06 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D7D \u0D15\u0D47\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41 \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D46\u0D33\u0D3F\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D18\u0D1F\u0D4D\u0D1F\u0D02?",
        optionsEn: ["SYN", "SYN-ACK", "ACK", "FIN"],
        optionsMl: ["SYN", "SYN-ACK", "ACK", "FIN"],
        correctIndex: 1,
        explanationEn: "Only an open, listening service returns SYN-ACK.",
        explanationMl: "\u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28\u0D4D \u0D15\u0D47\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D2E\u0D3E\u0D23\u0D4D SYN-ACK \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D."
      }
    ]
  },
  {
    key: "dns-resolution",
    titleEn: "DNS resolution path",
    titleMl: "DNS \u0D31\u0D46\u0D38\u0D32\u0D4D\u0D2F\u0D42\u0D37\u0D7B \u0D2A\u0D3E\u0D24",
    summaryEn: "Follow a name from the stub resolver to the authoritative server, and see caching effects.",
    summaryMl: "\u0D12\u0D30\u0D41 \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D7B \u0D28\u0D3E\u0D2E\u0D02 \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D2C\u0D4D \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D7C \u0D2E\u0D41\u0D24\u0D7D \u0D05\u0D25\u0D4B\u0D31\u0D3F\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D40\u0D35\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D35\u0D30\u0D46 \u0D2A\u0D3F\u0D28\u0D4D\u0D24\u0D41\u0D1F\u0D30\u0D41\u0D15.",
    icon: "dns",
    steps: [
      {
        titleEn: "Check the local cache",
        titleMl: "\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D15\u0D3E\u0D37\u0D46 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "The OS resolver checks its cache first. A TTL that has not expired answers instantly and the query never leaves your machine.",
        detailMl: "OS \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D7C \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D15\u0D3E\u0D37\u0D46 \u0D28\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. TTL \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D02 \u0D09\u0D1F\u0D7B \u0D32\u0D2D\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02, \u0D15\u0D4D\u0D35\u0D31\u0D3F \u0D2E\u0D46\u0D37\u0D40\u0D7B \u0D35\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D2A\u0D4B\u0D15\u0D3F\u0D32\u0D4D\u0D32."
      },
      {
        titleEn: "Ask the recursive resolver",
        titleMl: "\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D34\u0D4D\u0D38\u0D40\u0D35\u0D4D \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D31\u0D3F\u0D28\u0D4B\u0D1F\u0D4D \u0D1A\u0D4B\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "Your ISP or configured resolver (for example 1.1.1.1) walks the hierarchy: root, then the TLD, then the authoritative nameserver for the domain.",
        detailMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 ISP \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D7C (\u0D09\u0D26\u0D3E: 1.1.1.1) \u0D39\u0D48\u0D30\u0D3E\u0D7C\u0D15\u0D4D\u0D15\u0D3F \u0D2A\u0D3F\u0D28\u0D4D\u0D24\u0D41\u0D1F\u0D30\u0D41\u0D28\u0D4D\u0D28\u0D41: \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D, \u0D2A\u0D3F\u0D28\u0D4D\u0D28\u0D46 TLD, \u0D2A\u0D3F\u0D28\u0D4D\u0D28\u0D46 \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D05\u0D25\u0D4B\u0D31\u0D3F\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D40\u0D35\u0D4D \u0D28\u0D46\u0D2F\u0D3F\u0D02\u0D38\u0D7C\u0D35\u0D7C."
      },
      {
        titleEn: "Cache and answer",
        titleMl: "\u0D15\u0D3E\u0D37\u0D46 \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D15",
        detailEn: 'The answer is cached for the record TTL. This is why a DNS change can appear to "not work" for minutes or hours.',
        detailMl: '\u0D09\u0D24\u0D4D\u0D24\u0D30\u0D02 \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D4D TTL \u0D35\u0D30\u0D46 \u0D15\u0D3E\u0D37\u0D46 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D02. \u0D05\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D3E\u0D23\u0D4D DNS \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D02 \u0D2E\u0D3F\u0D28\u0D3F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D4B \u0D2E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D42\u0D31\u0D41\u0D15\u0D33\u0D4B "\u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32" \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D4B\u0D28\u0D4D\u0D28\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D.'
      }
    ],
    checks: [
      {
        promptEn: "You changed an A record but users still see the old IP. Why?",
        promptMl: "A \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D2F\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D7E \u0D2A\u0D34\u0D2F IP \u0D15\u0D3E\u0D23\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D?",
        optionsEn: ["The browser caches HTML", "Recursive resolvers still hold the old record until TTL expiry", "DNS only works over UDP", "The server is down"],
        optionsMl: ["\u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D7C HTML \u0D15\u0D3E\u0D37\u0D46 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41", "TTL \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D41\u0D35\u0D30\u0D46 \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D31\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D2A\u0D34\u0D2F \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D4D", "DNS UDP-\u0D2F\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02", "\u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D21\u0D57\u0D7A"],
        correctIndex: 1,
        explanationEn: "Cached records live until their TTL expires.",
        explanationMl: "\u0D15\u0D3E\u0D37\u0D46 \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D41\u0D15\u0D7E TTL \u0D24\u0D40\u0D30\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D41\u0D35\u0D30\u0D46 \u0D28\u0D3F\u0D32\u0D28\u0D3F\u0D7D\u0D15\u0D4D\u0D15\u0D41\u0D02."
      },
      {
        promptEn: "Which record type maps a name to an IPv6 address?",
        promptMl: "\u0D0F\u0D24\u0D4D \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D4D \u0D24\u0D30\u0D02 \u0D28\u0D3E\u0D2E\u0D24\u0D4D\u0D24\u0D46 IPv6 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D24\u0D4D\u0D24\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D3E\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41?",
        optionsEn: ["A", "AAAA", "CNAME", "MX"],
        optionsMl: ["A", "AAAA", "CNAME", "MX"],
        correctIndex: 1,
        explanationEn: "AAAA holds IPv6 addresses; A holds IPv4.",
        explanationMl: "AAAA IPv6 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E; A IPv4 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E."
      }
    ]
  },
  {
    key: "subnetting",
    titleEn: "Subnetting workshop",
    titleMl: "\u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D\u0D37\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D",
    summaryEn: "Split a network into /26 blocks and check your answers live.",
    summaryMl: "\u0D12\u0D30\u0D41 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D /26 \u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D33\u0D3E\u0D2F\u0D3F \u0D35\u0D3F\u0D2D\u0D1C\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D19\u0D4D\u0D19\u0D7E \u0D09\u0D1F\u0D7B \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    icon: "subnet",
    steps: [
      {
        titleEn: "Count the bits",
        titleMl: "\u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D0E\u0D23\u0D4D\u0D23\u0D41\u0D15",
        detailEn: "A /26 borrows 2 host bits, so each subnet has 2^6 = 64 addresses: 62 usable hosts plus network and broadcast.",
        detailMl: "/26 \u0D30\u0D23\u0D4D\u0D1F\u0D4D \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2C\u0D3F\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D15\u0D1F\u0D2E\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D05\u0D24\u0D3F\u0D28\u0D3E\u0D7D \u0D13\u0D30\u0D4B \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D41\u0D02 2^6 = 64 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E: 62 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E, \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D02 \u0D15\u0D42\u0D1F\u0D3F."
      },
      {
        titleEn: "Find the boundaries",
        titleMl: "\u0D05\u0D24\u0D3F\u0D30\u0D41\u0D15\u0D7E \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15",
        detailEn: "Blocks start at multiples of 64 in the last octet: .0, .64, .128, .192. The broadcast is the last address of each block.",
        detailMl: "\u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D7E \u0D05\u0D35\u0D38\u0D3E\u0D28 \u0D12\u0D15\u0D4D\u0D1F\u0D31\u0D4D\u0D31\u0D3F\u0D7D 64-\u0D28\u0D4D\u0D31\u0D46 \u0D17\u0D41\u0D23\u0D3F\u0D24\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D41\u0D28\u0D4D\u0D28\u0D41: .0, .64, .128, .192. \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D13\u0D30\u0D4B \u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D3F\u0D28\u0D4D\u0D31\u0D46\u0D2F\u0D41\u0D02 \u0D05\u0D35\u0D38\u0D3E\u0D28 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02."
      },
      {
        titleEn: "Verify with the calculator",
        titleMl: "\u0D15\u0D3E\u0D7D\u0D15\u0D4D\u0D15\u0D41\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "Use the toolkit subnet calculator with a host such as 192.168.10.150/26 and compare network, broadcast and host range with your own work.",
        detailMl: "\u0D1F\u0D42\u0D7E\u0D15\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D38\u0D2C\u0D4D\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D15\u0D3E\u0D7D\u0D15\u0D4D\u0D15\u0D41\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D31\u0D3F\u0D7D 192.168.10.150/26 \u0D2A\u0D4B\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D28\u0D7D\u0D15\u0D3F \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D, \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D, \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D36\u0D4D\u0D30\u0D47\u0D23\u0D3F \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D15\u0D23\u0D15\u0D4D\u0D15\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D24\u0D3E\u0D30\u0D24\u0D2E\u0D4D\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15."
      }
    ],
    checks: [
      {
        promptEn: "How many usable hosts does a /28 provide?",
        promptMl: "/28 \u0D0E\u0D24\u0D4D\u0D30 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41?",
        optionsEn: ["14", "16", "30", "6"],
        optionsMl: ["14", "16", "30", "6"],
        correctIndex: 0,
        explanationEn: "16 addresses minus network and broadcast = 14 usable.",
        explanationMl: "16 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D2C\u0D4D\u0D30\u0D4B\u0D21\u0D4D\u0D15\u0D3E\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D02 \u0D15\u0D34\u0D3F\u0D1E\u0D4D\u0D1E\u0D4D 14 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D2F\u0D4B\u0D17\u0D4D\u0D2F\u0D02."
      },
      {
        promptEn: "What is the network address of 10.0.5.200/25?",
        promptMl: "10.0.5.200/25-\u0D28\u0D4D\u0D31\u0D46 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02?",
        optionsEn: ["10.0.5.0", "10.0.5.128", "10.0.5.192", "10.0.5.255"],
        optionsMl: ["10.0.5.0", "10.0.5.128", "10.0.5.192", "10.0.5.255"],
        correctIndex: 1,
        explanationEn: "/25 blocks are 0-127 and 128-255, so .200 is in the second block.",
        explanationMl: "/25 \u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D7E 0-127, 128-255; .200 \u0D30\u0D23\u0D4D\u0D1F\u0D3E\u0D02 \u0D2C\u0D4D\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D3F\u0D7D."
      }
    ]
  },
  {
    key: "http-request",
    titleEn: "HTTP request and response",
    titleMl: "HTTP \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D2F\u0D41\u0D02 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23\u0D35\u0D41\u0D02",
    summaryEn: "Build a request, watch status codes, and see how security headers change the response.",
    summaryMl: "\u0D12\u0D30\u0D41 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D31\u0D4D\u0D31\u0D38\u0D4D \u0D15\u0D4B\u0D21\u0D41\u0D15\u0D7E \u0D15\u0D3E\u0D23\u0D41\u0D15, \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E \u0D0E\u0D19\u0D4D\u0D19\u0D28\u0D46 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D02 \u0D35\u0D30\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41 \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D15\u0D3E\u0D23\u0D41\u0D15.",
    icon: "web",
    steps: [
      {
        titleEn: "Request line and headers",
        titleMl: "\u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D3E \u0D35\u0D30\u0D3F\u0D2F\u0D41\u0D02 \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D33\u0D41\u0D02",
        detailEn: "GET /api/health HTTP/1.1 plus Host, Accept and Cookie headers. Cookies carry the session; never put secrets in a URL.",
        detailMl: "GET /api/health HTTP/1.1, \u0D15\u0D42\u0D1F\u0D46 Host, Accept, Cookie \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E. \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F \u0D38\u0D46\u0D37\u0D7B \u0D35\u0D39\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41; URL-\u0D7D \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E \u0D35\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D."
      },
      {
        titleEn: "Status codes",
        titleMl: "\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D31\u0D4D\u0D31\u0D38\u0D4D \u0D15\u0D4B\u0D21\u0D41\u0D15\u0D7E",
        detailEn: "2xx success, 3xx redirect, 4xx client error, 5xx server error. A 401 means authentication is missing; 403 means it succeeded but authorisation failed.",
        detailMl: "2xx \u0D35\u0D3F\u0D1C\u0D2F\u0D02, 3xx \u0D31\u0D40\u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D4D, 4xx \u0D15\u0D4D\u0D32\u0D2F\u0D28\u0D4D\u0D31\u0D4D \u0D2A\u0D3F\u0D36\u0D15\u0D4D, 5xx \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D2A\u0D3F\u0D36\u0D15\u0D4D. 401 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D07\u0D32\u0D4D\u0D32; 403 \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D09\u0D23\u0D4D\u0D1F\u0D4D \u0D2A\u0D15\u0D4D\u0D37\u0D47 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D07\u0D32\u0D4D\u0D32."
      },
      {
        titleEn: "Security headers",
        titleMl: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E",
        detailEn: "Content-Security-Policy limits script sources, HSTS forces HTTPS, X-Content-Type-Options stops MIME sniffing, Referrer-Policy limits leakage.",
        detailMl: "Content-Security-Policy \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D09\u0D31\u0D35\u0D3F\u0D1F\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41, HSTS HTTPS \u0D28\u0D3F\u0D7C\u0D2C\u0D28\u0D4D\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, X-Content-Type-Options MIME \u0D38\u0D4D\u0D28\u0D3F\u0D2B\u0D3F\u0D02\u0D17\u0D4D \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41."
      }
    ],
    checks: [
      {
        promptEn: "A logged-in user requests another user's record and receives 403. What is correct?",
        promptMl: "\u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D4D \u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D30\u0D3E\u0D33\u0D41\u0D1F\u0D46 \u0D31\u0D46\u0D15\u0D4D\u0D15\u0D4B\u0D7C\u0D21\u0D4D \u0D1A\u0D4B\u0D26\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D 403 \u0D32\u0D2D\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F\u0D24\u0D4D?",
        optionsEn: ["The session expired", "Authentication worked, authorisation denied", "The server crashed", "The route does not exist"],
        optionsMl: ["\u0D38\u0D46\u0D37\u0D7B \u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D41", "\u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D35\u0D3F\u0D1C\u0D2F\u0D3F\u0D1A\u0D4D\u0D1A\u0D41, \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D28\u0D3F\u0D37\u0D47\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D41", "\u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D15\u0D4D\u0D30\u0D3E\u0D37\u0D4D", "\u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D07\u0D32\u0D4D\u0D32"],
        correctIndex: 1,
        explanationEn: "403 is an authorisation decision, not an authentication failure.",
        explanationMl: "403 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D24\u0D40\u0D30\u0D41\u0D2E\u0D3E\u0D28\u0D2E\u0D3E\u0D23\u0D4D, \u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2E\u0D32\u0D4D\u0D32."
      },
      {
        promptEn: "Which header most directly reduces XSS impact?",
        promptMl: "XSS \u0D06\u0D18\u0D3E\u0D24\u0D02 \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D28\u0D47\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D4D \u0D15\u0D41\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D39\u0D46\u0D21\u0D7C?",
        optionsEn: ["Content-Security-Policy", "Cache-Control", "Accept-Encoding", "ETag"],
        optionsMl: ["Content-Security-Policy", "Cache-Control", "Accept-Encoding", "ETag"],
        correctIndex: 0,
        explanationEn: "A strict CSP blocks inline and third-party script execution.",
        explanationMl: "\u0D15\u0D7C\u0D36\u0D28\u0D2E\u0D3E\u0D2F CSP \u0D07\u0D7B\u0D32\u0D48\u0D7B, \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D3E\u0D02 \u0D15\u0D15\u0D4D\u0D37\u0D3F \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D37\u0D7B \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41."
      }
    ]
  },
  {
    key: "firewall-rules",
    titleEn: "Firewall rule builder",
    titleMl: "\u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D31\u0D42\u0D7E \u0D2C\u0D3F\u0D7D\u0D21\u0D7C",
    summaryEn: "Order rules and predict which packets pass. First match wins.",
    summaryMl: "\u0D31\u0D42\u0D33\u0D41\u0D15\u0D7E \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D0F\u0D24\u0D4D \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D15\u0D1F\u0D15\u0D4D\u0D15\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D1A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D06\u0D26\u0D4D\u0D2F \u0D2E\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D35\u0D3F\u0D1C\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.",
    icon: "firewall",
    steps: [
      {
        titleEn: "Default deny",
        titleMl: "\u0D38\u0D4D\u0D35\u0D24\u0D47 \u0D28\u0D3F\u0D37\u0D47\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "Start with deny all, then allow only what the service needs. An allow-list fails safe; a deny-list fails open.",
        detailMl: "\u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D02 \u0D28\u0D3F\u0D37\u0D47\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D24\u0D41\u0D1F\u0D19\u0D4D\u0D19\u0D3F \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D3F\u0D28\u0D4D \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D41\u0D33\u0D4D\u0D33\u0D24\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D05\u0D32\u0D35\u0D7B\u0D38\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41."
      },
      {
        titleEn: "Be specific",
        titleMl: "\u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "Allow 443 from any to the web server, allow 22 only from the admin VPN range. Never allow 22 from 0.0.0.0/0.",
        detailMl: "\u0D0F\u0D24\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D35\u0D46\u0D2C\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D 443 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, 22 \u0D05\u0D21\u0D4D\u0D2E\u0D3F\u0D7B VPN \u0D36\u0D4D\u0D30\u0D47\u0D23\u0D3F\u0D2F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02. 0.0.0.0/0-\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D 22 \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D."
      },
      {
        titleEn: "Order matters",
        titleMl: "\u0D15\u0D4D\u0D30\u0D2E\u0D02 \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28\u0D02",
        detailEn: 'If "deny all" appears first, every later allow rule is dead. Place specific allows above broad denies and log the default deny.',
        detailMl: '"deny all" \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D35\u0D28\u0D4D\u0D28\u0D3E\u0D7D \u0D2A\u0D3F\u0D28\u0D4D\u0D28\u0D40\u0D1F\u0D41\u0D33\u0D4D\u0D33 allow \u0D31\u0D42\u0D33\u0D41\u0D15\u0D7E \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D32\u0D4D\u0D32. \u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F allow-\u0D15\u0D7E \u0D2E\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D35\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D21\u0D3F\u0D2B\u0D4B\u0D7E\u0D1F\u0D4D\u0D1F\u0D4D \u0D21\u0D3F\u0D28\u0D48 \u0D32\u0D4B\u0D17\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.'
      }
    ],
    checks: [
      {
        promptEn: "Rules: 1 deny tcp any 22, 2 allow tcp 10.8.0.0/24 22, 3 allow tcp any 443. A packet from 10.8.0.5 to 22 is\u2026",
        promptMl: "\u0D31\u0D42\u0D33\u0D41\u0D15\u0D7E: 1 deny tcp any 22, 2 allow tcp 10.8.0.0/24 22, 3 allow tcp any 443. 10.8.0.5-\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D 22-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D\u2026",
        optionsEn: ["Allowed by rule 2", "Denied by rule 1", "Allowed by rule 3", "Dropped for no match"],
        optionsMl: ["\u0D31\u0D42\u0D7E 2 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41", "\u0D31\u0D42\u0D7E 1 \u0D28\u0D3F\u0D37\u0D47\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41", "\u0D31\u0D42\u0D7E 3 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41", "\u0D2E\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D21\u0D4D\u0D30\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D"],
        correctIndex: 1,
        explanationEn: "First match wins, and rule 1 denies all SSH before rule 2 can allow the VPN.",
        explanationMl: "\u0D06\u0D26\u0D4D\u0D2F \u0D2E\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D35\u0D3F\u0D1C\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41; \u0D31\u0D42\u0D7E 1 \u0D0E\u0D32\u0D4D\u0D32\u0D3E SSH-\u0D09\u0D02 \u0D28\u0D3F\u0D37\u0D47\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
      },
      {
        promptEn: "Why log the default deny rule?",
        promptMl: "\u0D21\u0D3F\u0D2B\u0D4B\u0D7E\u0D1F\u0D4D\u0D1F\u0D4D \u0D21\u0D3F\u0D28\u0D48 \u0D31\u0D42\u0D7E \u0D0E\u0D28\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D32\u0D4B\u0D17\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D23\u0D02?",
        optionsEn: ["To slow the firewall", "To detect scanning and misconfiguration", "To satisfy DNS", "To compress logs"],
        optionsMl: ["\u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D2E\u0D28\u0D4D\u0D26\u0D17\u0D24\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B", "\u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D3F\u0D02\u0D17\u0D41\u0D02 \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D2F \u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D41\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3E\u0D7B", "DNS \u0D24\u0D43\u0D2A\u0D4D\u0D24\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D3E\u0D7B", "\u0D32\u0D4B\u0D17\u0D4D \u0D15\u0D02\u0D2A\u0D4D\u0D30\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B"],
        correctIndex: 1,
        explanationEn: "Deny logs reveal probes and accidental blocks.",
        explanationMl: "\u0D21\u0D3F\u0D28\u0D48 \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D2A\u0D4D\u0D30\u0D4B\u0D2C\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D05\u0D2C\u0D26\u0D4D\u0D27 \u0D24\u0D1F\u0D38\u0D4D\u0D38\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41."
      }
    ]
  },
  {
    key: "auth-flow",
    titleEn: "Authentication flow",
    titleMl: "\u0D13\u0D24\u0D28\u0D4D\u0D31\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D2B\u0D4D\u0D32\u0D4B",
    summaryEn: "Walk a login from hashing to session cookie, and spot the unsafe variants.",
    summaryMl: "\u0D39\u0D3E\u0D37\u0D3F\u0D02\u0D17\u0D4D \u0D2E\u0D41\u0D24\u0D7D \u0D38\u0D46\u0D37\u0D7B \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F \u0D35\u0D30\u0D46 \u0D32\u0D4B\u0D17\u0D3F\u0D7B \u0D2A\u0D3F\u0D28\u0D4D\u0D24\u0D41\u0D1F\u0D30\u0D41\u0D15, \u0D05\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D35\u0D15\u0D2D\u0D47\u0D26\u0D19\u0D4D\u0D19\u0D7E \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15.",
    icon: "lock",
    steps: [
      {
        titleEn: "Verify the password",
        titleMl: "\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "Look up the user by email, then compare the submitted password with a salted hash (scrypt, bcrypt or Argon2). Never store or log plaintext.",
        detailMl: "\u0D07\u0D2E\u0D46\u0D2F\u0D3F\u0D7D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F \u0D38\u0D2E\u0D7C\u0D2A\u0D4D\u0D2A\u0D3F\u0D1A\u0D4D\u0D1A \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D38\u0D3E\u0D7E\u0D1F\u0D4D\u0D1F\u0D21\u0D4D \u0D39\u0D3E\u0D37\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D24\u0D3E\u0D30\u0D24\u0D2E\u0D4D\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15 (scrypt, bcrypt, Argon2). \u0D2A\u0D4D\u0D32\u0D46\u0D2F\u0D3F\u0D7B\u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D."
      },
      {
        titleEn: "Create a server-side session",
        titleMl: "\u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D38\u0D48\u0D21\u0D4D \u0D38\u0D46\u0D37\u0D7B \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "Generate a random token, store only its hash in the database, and send the token in a HttpOnly, SameSite cookie over HTTPS.",
        detailMl: "\u0D31\u0D3E\u0D7B\u0D21\u0D02 \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D4D\u0D15\u0D3F \u0D05\u0D24\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D39\u0D3E\u0D37\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D3F\u0D7D \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A HttpOnly, SameSite \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D2F\u0D3F\u0D7D HTTPS \u0D35\u0D34\u0D3F \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D15."
      },
      {
        titleEn: "Authorise every request",
        titleMl: "\u0D13\u0D30\u0D4B \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D2F\u0D41\u0D02 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "Check the session on the server for each protected route, and scope queries by user_id. A hidden button is not access control.",
        detailMl: "\u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D13\u0D30\u0D4B \u0D24\u0D35\u0D23\u0D2F\u0D41\u0D02 \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D \u0D38\u0D46\u0D37\u0D7B \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D15\u0D7E user_id \u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D2A\u0D30\u0D3F\u0D27\u0D3F \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15. \u0D2E\u0D31\u0D1E\u0D4D\u0D1E \u0D2C\u0D1F\u0D4D\u0D1F\u0D7A \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D15\u0D7A\u0D1F\u0D4D\u0D30\u0D4B\u0D7E \u0D05\u0D32\u0D4D\u0D32."
      }
    ],
    checks: [
      {
        promptEn: "Where should the session token be stored so JavaScript cannot read it?",
        promptMl: "JavaScript-\u0D28\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D3E\u0D24\u0D4D\u0D24 \u0D35\u0D3F\u0D27\u0D02 \u0D38\u0D46\u0D37\u0D7B \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A \u0D0E\u0D35\u0D3F\u0D1F\u0D46 \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02?",
        optionsEn: ["localStorage", "sessionStorage", "HttpOnly cookie", "A global variable"],
        optionsMl: ["localStorage", "sessionStorage", "HttpOnly \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F", "\u0D17\u0D4D\u0D32\u0D4B\u0D2C\u0D7D \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D7E"],
        correctIndex: 2,
        explanationEn: "HttpOnly cookies are invisible to JavaScript, which limits XSS token theft.",
        explanationMl: "HttpOnly \u0D15\u0D41\u0D15\u0D4D\u0D15\u0D3F\u0D15\u0D7E JavaScript-\u0D28\u0D4D \u0D05\u0D26\u0D43\u0D36\u0D4D\u0D2F\u0D2E\u0D3E\u0D23\u0D4D, XSS \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D7A \u0D2E\u0D4B\u0D37\u0D23\u0D02 \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41."
      },
      {
        promptEn: "Which check stops user A from reading user B's conversation?",
        promptMl: "\u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D4D A-\u0D2F\u0D46 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D4D B-\u0D2F\u0D41\u0D1F\u0D46 \u0D38\u0D02\u0D2D\u0D3E\u0D37\u0D23\u0D02 \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D?",
        optionsEn: ["Hiding the link in the UI", "Filtering the query by the session user id", "Using HTTPS", "Minifying JavaScript"],
        optionsMl: ["UI-\u0D2F\u0D3F\u0D7D \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D2E\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15", "\u0D38\u0D46\u0D37\u0D7B \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D4D\u0D31\u0D46 id \u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D15\u0D4D\u0D35\u0D31\u0D3F \u0D2B\u0D3F\u0D7D\u0D1F\u0D4D\u0D1F\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15", "HTTPS \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15", "JavaScript \u0D2E\u0D3F\u0D28\u0D3F\u0D2B\u0D48"],
        correctIndex: 1,
        explanationEn: "Server-side ownership checks are the only real control.",
        explanationMl: "\u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D38\u0D48\u0D21\u0D4D \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D2E\u0D3E\u0D23\u0D4D \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D02."
      }
    ]
  },
  {
    key: "log-investigation",
    titleEn: "Log investigation",
    titleMl: "\u0D32\u0D4B\u0D17\u0D4D \u0D05\u0D28\u0D4D\u0D35\u0D47\u0D37\u0D23\u0D02",
    summaryEn: "Triage a synthetic web log and decide whether to escalate.",
    summaryMl: "\u0D38\u0D3F\u0D28\u0D4D\u0D24\u0D31\u0D4D\u0D31\u0D3F\u0D15\u0D4D \u0D35\u0D46\u0D2C\u0D4D \u0D32\u0D4B\u0D17\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D0E\u0D38\u0D4D\u0D15\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D23\u0D2E\u0D4B \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D24\u0D40\u0D30\u0D41\u0D2E\u0D3E\u0D28\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    icon: "logs",
    steps: [
      {
        titleEn: "Baseline first",
        titleMl: "\u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D2C\u0D47\u0D38\u0D4D\u0D32\u0D48\u0D7B",
        detailEn: "Know what normal looks like: request rate per IP, common user agents, typical status codes. Anomalies only make sense against a baseline.",
        detailMl: "\u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D0E\u0D28\u0D4D\u0D24\u0D3E\u0D23\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D05\u0D31\u0D3F\u0D2F\u0D41\u0D15: IP-\u0D2F\u0D3F\u0D32\u0D46 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D28\u0D3F\u0D30\u0D15\u0D4D\u0D15\u0D4D, \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D2F\u0D42\u0D38\u0D7C \u0D0F\u0D1C\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E, \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D31\u0D4D\u0D31\u0D38\u0D4D \u0D15\u0D4B\u0D21\u0D41\u0D15\u0D7E."
      },
      {
        titleEn: "Look for patterns",
        titleMl: "\u0D2A\u0D3E\u0D31\u0D4D\u0D31\u0D47\u0D23\u0D41\u0D15\u0D7E \u0D28\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D15",
        detailEn: "Many 404s from one IP suggest scanning. A burst of 401s suggests password guessing. A single 200 after many 401s suggests success.",
        detailMl: "\u0D12\u0D30\u0D41 IP-\u0D2F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D28\u0D3F\u0D30\u0D35\u0D27\u0D3F 404 \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D3F\u0D02\u0D17\u0D4D \u0D38\u0D42\u0D1A\u0D28. 401 \u0D15\u0D42\u0D1F\u0D4D\u0D1F\u0D02 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D0A\u0D39\u0D3F\u0D15\u0D4D\u0D15\u0D7D. 401-\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D36\u0D47\u0D37\u0D2E\u0D41\u0D33\u0D4D\u0D33 200 \u0D35\u0D3F\u0D1C\u0D2F\u0D02."
      },
      {
        titleEn: "Decide and document",
        titleMl: "\u0D24\u0D40\u0D30\u0D41\u0D2E\u0D3E\u0D28\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D30\u0D47\u0D16\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D15",
        detailEn: "Write the timeline, affected accounts, evidence and next action. Escalate on confirmed compromise; tune alerts on false positives.",
        detailMl: "\u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B, \u0D2C\u0D3E\u0D27\u0D3F\u0D24 \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E, \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D, \u0D05\u0D1F\u0D41\u0D24\u0D4D\u0D24 \u0D28\u0D1F\u0D2A\u0D1F\u0D3F \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D15. \u0D38\u0D4D\u0D25\u0D3F\u0D30\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A \u0D15\u0D4B\u0D02\u0D2A\u0D4D\u0D30\u0D4A\u0D2E\u0D48\u0D38\u0D3F\u0D7D \u0D0E\u0D38\u0D4D\u0D15\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15."
      }
    ],
    checks: [
      {
        promptEn: "One IP requests /admin, /backup.zip and /.env in 4 seconds. What is this?",
        promptMl: "\u0D12\u0D30\u0D41 IP 4 \u0D38\u0D46\u0D15\u0D4D\u0D15\u0D7B\u0D21\u0D3F\u0D7D /admin, /backup.zip, /.env \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D07\u0D24\u0D46\u0D28\u0D4D\u0D24\u0D4D?",
        optionsEn: ["Normal browsing", "Automated content discovery", "A CDN prefetch", "A DNS failure"],
        optionsMl: ["\u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D3F\u0D02\u0D17\u0D4D", "\u0D13\u0D1F\u0D4D\u0D1F\u0D4B\u0D2E\u0D47\u0D31\u0D4D\u0D31\u0D21\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D28\u0D4D\u0D31\u0D4D \u0D21\u0D3F\u0D38\u0D4D\u0D15\u0D35\u0D31\u0D3F", "CDN \u0D2A\u0D4D\u0D30\u0D40\u0D2B\u0D46\u0D1A\u0D4D\u0D1A\u0D4D", "DNS \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D02"],
        correctIndex: 1,
        explanationEn: "Rapid requests for sensitive paths are a classic scanner signature.",
        explanationMl: "\u0D38\u0D46\u0D7B\u0D38\u0D3F\u0D31\u0D4D\u0D31\u0D40\u0D35\u0D4D \u0D2A\u0D3E\u0D24\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33 \u0D35\u0D47\u0D17\u0D24\u0D4D\u0D24\u0D3F\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D7C \u0D32\u0D15\u0D4D\u0D37\u0D23\u0D2E\u0D3E\u0D23\u0D4D."
      },
      {
        promptEn: "What belongs in an incident note?",
        promptMl: "\u0D07\u0D7B\u0D38\u0D3F\u0D21\u0D28\u0D4D\u0D31\u0D4D \u0D15\u0D41\u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D0E\u0D28\u0D4D\u0D24\u0D4D \u0D35\u0D47\u0D23\u0D02?",
        optionsEn: ["Only the attacker IP", "Timeline, evidence, affected assets and actions taken", "The full log file pasted", "Personal opinions"],
        optionsMl: ["\u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D3F\u0D2F\u0D41\u0D1F\u0D46 IP \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02", "\u0D1F\u0D48\u0D02\u0D32\u0D48\u0D7B, \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D4D, \u0D2C\u0D3E\u0D27\u0D3F\u0D24 \u0D06\u0D38\u0D4D\u0D24\u0D3F\u0D15\u0D7E, \u0D38\u0D4D\u0D35\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A \u0D28\u0D1F\u0D2A\u0D1F\u0D3F\u0D15\u0D7E", "\u0D2E\u0D41\u0D34\u0D41\u0D35\u0D7B \u0D32\u0D4B\u0D17\u0D4D \u0D2B\u0D2F\u0D7D", "\u0D35\u0D4D\u0D2F\u0D15\u0D4D\u0D24\u0D3F\u0D2A\u0D30\u0D2E\u0D3E\u0D2F \u0D05\u0D2D\u0D3F\u0D2A\u0D4D\u0D30\u0D3E\u0D2F\u0D19\u0D4D\u0D19\u0D7E"],
        correctIndex: 1,
        explanationEn: "Facts and actions let the next responder continue without guessing.",
        explanationMl: "\u0D35\u0D38\u0D4D\u0D24\u0D41\u0D24\u0D15\u0D33\u0D41\u0D02 \u0D28\u0D1F\u0D2A\u0D1F\u0D3F\u0D15\u0D33\u0D41\u0D02 \u0D05\u0D1F\u0D41\u0D24\u0D4D\u0D24 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23\u0D15\u0D4D\u0D15\u0D3E\u0D30\u0D28\u0D4D \u0D38\u0D39\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
      }
    ]
  },
  {
    key: "owasp-demo",
    titleEn: "OWASP injection demo (toy)",
    titleMl: "OWASP \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D21\u0D46\u0D2E\u0D4B (\u0D1F\u0D4B\u0D2F\u0D4D)",
    summaryEn: "A harmless in-memory query simulator showing why concatenation breaks and parameters do not.",
    summaryMl: "\u0D15\u0D7A\u0D15\u0D3E\u0D31\u0D4D\u0D31\u0D28\u0D47\u0D37\u0D7B \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D24\u0D15\u0D30\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D41\u0D15\u0D7E \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D23\u0D4D \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D39\u0D3E\u0D28\u0D3F\u0D15\u0D30\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D38\u0D3F\u0D2E\u0D41\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D7C.",
    icon: "bug",
    steps: [
      {
        titleEn: "Normal input",
        titleMl: "\u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D",
        detailEn: `Searching for "alice" builds SELECT * FROM notes WHERE owner = 'alice'. One row is returned.`,
        detailMl: `"alice" \u0D24\u0D3F\u0D30\u0D2F\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E SELECT * FROM notes WHERE owner = 'alice' \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D12\u0D30\u0D41 \u0D35\u0D30\u0D3F \u0D32\u0D2D\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.`
      },
      {
        titleEn: "Injected input",
        titleMl: "\u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D",
        detailEn: "The string ' OR 1=1 -- turns the condition into a tautology, so every row matches. In a real app this leaks data; here it is simulated with local objects.",
        detailMl: "' OR 1=1 -- \u0D0E\u0D28\u0D4D\u0D28 \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D35\u0D4D\u0D2F\u0D35\u0D38\u0D4D\u0D25\u0D2F\u0D46 \u0D0E\u0D2A\u0D4D\u0D2A\u0D4B\u0D34\u0D41\u0D02 \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D35\u0D30\u0D3F\u0D15\u0D33\u0D41\u0D02 \u0D2E\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D06\u0D2A\u0D4D\u0D2A\u0D3F\u0D7D \u0D07\u0D24\u0D4D \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D1A\u0D4B\u0D31\u0D41\u0D28\u0D4D\u0D28\u0D41; \u0D07\u0D35\u0D3F\u0D1F\u0D46 \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D12\u0D2C\u0D4D\u0D1C\u0D15\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D \u0D38\u0D3F\u0D2E\u0D41\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41."
      },
      {
        titleEn: "The parameterised fix",
        titleMl: "\u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D48\u0D38\u0D4D\u0D21\u0D4D \u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D02",
        detailEn: "With a bound parameter the whole input is treated as data: SELECT * FROM notes WHERE owner = ?. The injection becomes a literal name that matches nothing.",
        detailMl: "\u0D2C\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D3E\u0D7D \u0D2E\u0D41\u0D34\u0D41\u0D35\u0D7B \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D41\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D3E\u0D2F\u0D3F \u0D15\u0D23\u0D15\u0D4D\u0D15\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D02: SELECT * FROM notes WHERE owner = ?. \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3E\u0D2F\u0D3F \u0D2E\u0D3E\u0D1A\u0D4D\u0D1A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D4D\u0D24 \u0D2A\u0D47\u0D30\u0D3E\u0D2F\u0D3F \u0D2E\u0D3E\u0D31\u0D41\u0D28\u0D4D\u0D28\u0D41."
      }
    ],
    checks: [
      {
        promptEn: "Why does parameter binding stop SQL injection?",
        promptMl: "\u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D7C \u0D2C\u0D48\u0D7B\u0D21\u0D3F\u0D02\u0D17\u0D4D SQL \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D4D?",
        optionsEn: ["It escapes quotes with a blacklist", "The SQL structure is parsed before the value is supplied", "It hides errors", "It encrypts the value"],
        optionsMl: ["\u0D2C\u0D4D\u0D32\u0D3E\u0D15\u0D4D\u0D15\u0D4D\u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D15\u0D4D\u0D35\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D38\u0D4D\u0D15\u0D47\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41", "\u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D SQL \u0D18\u0D1F\u0D28 \u0D2A\u0D3E\u0D34\u0D4D\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41", "\u0D2A\u0D3F\u0D36\u0D15\u0D41\u0D15\u0D7E \u0D2E\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41", "\u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D02 \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41"],
        correctIndex: 1,
        explanationEn: "The value can never change the statement structure.",
        explanationMl: "\u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D18\u0D1F\u0D28 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32."
      },
      {
        promptEn: "Which additional control limits damage if injection still happens?",
        promptMl: "\u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D28\u0D1F\u0D28\u0D4D\u0D28\u0D3E\u0D32\u0D41\u0D02 \u0D06\u0D18\u0D3E\u0D24\u0D02 \u0D2A\u0D30\u0D3F\u0D2E\u0D3F\u0D24\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28 \u0D05\u0D27\u0D3F\u0D15 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D23\u0D02?",
        optionsEn: ["Least-privilege database accounts", "Longer session timeouts", "More CSS", "Disabling logs"],
        optionsMl: ["\u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D4D \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D41\u0D15\u0D7E", "\u0D28\u0D40\u0D23\u0D4D\u0D1F \u0D38\u0D46\u0D37\u0D7B \u0D1F\u0D48\u0D02\u0D14\u0D1F\u0D4D\u0D1F\u0D4D", "\u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D CSS", "\u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D13\u0D2B\u0D4D"],
        correctIndex: 0,
        explanationEn: "A least-privilege account cannot read tables it does not need.",
        explanationMl: "\u0D15\u0D41\u0D31\u0D1E\u0D4D\u0D1E \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D15\u0D4D\u0D15\u0D57\u0D23\u0D4D\u0D1F\u0D3F\u0D28\u0D4D \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D1F\u0D47\u0D2C\u0D3F\u0D33\u0D41\u0D15\u0D7E \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32."
      }
    ]
  }
];
function findLab(key) {
  return LABS.find((lab) => lab.key === key);
}

// server/content/commands.ts
var COMMANDS = [
  {
    id: "termux-update",
    track: "termux",
    category: "setup",
    command: "pkg update && pkg upgrade -y",
    title: { en: "Update Termux packages", ml: "Termux \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: {
      en: "Refresh the package index and upgrade every installed Termux package.",
      ml: "\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D4D \u0D38\u0D42\u0D1A\u0D3F\u0D15 \u0D2A\u0D41\u0D24\u0D41\u0D15\u0D4D\u0D15\u0D3F \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D0E\u0D32\u0D4D\u0D32\u0D3E Termux \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D05\u0D2A\u0D4D\u0D17\u0D4D\u0D30\u0D47\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41."
    },
    explanation: {
      en: 'pkg is a wrapper around apt inside Termux. Running update first avoids "package not found" errors caused by an old index.',
      ml: 'Termux-\u0D7D pkg \u0D0E\u0D28\u0D4D\u0D28\u0D24\u0D4D apt-\u0D28\u0D4D\u0D31\u0D46 \u0D31\u0D3E\u0D2A\u0D4D\u0D2A\u0D7C \u0D06\u0D23\u0D4D. \u0D06\u0D26\u0D4D\u0D2F\u0D02 update \u0D13\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D3E\u0D7D \u0D2A\u0D34\u0D2F \u0D38\u0D42\u0D1A\u0D3F\u0D15 \u0D2E\u0D42\u0D32\u0D02 \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D41\u0D28\u0D4D\u0D28 "package not found" \u0D2A\u0D3F\u0D36\u0D15\u0D41\u0D15\u0D7E \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D02.'
    },
    prerequisites: { en: "Termux installed from F-Droid (Play Store build is outdated).", ml: "F-Droid-\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24 Termux (Play Store \u0D2A\u0D24\u0D3F\u0D2A\u0D4D\u0D2A\u0D4D \u0D2A\u0D34\u0D2F\u0D24\u0D3E\u0D23\u0D4D)." },
    output: "Checking availability of current mirror...\nUpgrading...\nAll packages are up to date.",
    risks: {
      en: "Upgrades can change dependency versions; avoid running mid-task on a configured device.",
      ml: "\u0D05\u0D2A\u0D4D\u0D17\u0D4D\u0D30\u0D47\u0D21\u0D4D \u0D21\u0D3F\u0D2A\u0D4D\u0D2A\u0D7B\u0D21\u0D7B\u0D38\u0D3F \u0D2A\u0D24\u0D3F\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D02; \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D1C\u0D4B\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D3F\u0D1F\u0D2F\u0D3F\u0D7D \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15."
    },
    undo: { en: "Package upgrades are not automatically reversible; reinstall specific packages if needed.", ml: "\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D4D \u0D05\u0D2A\u0D4D\u0D17\u0D4D\u0D30\u0D47\u0D21\u0D41\u0D15\u0D7E \u0D38\u0D4D\u0D35\u0D2F\u0D02 \u0D2A\u0D34\u0D2F\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D3E\u0D35\u0D3F\u0D32\u0D4D\u0D32; \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D4D\u0D30\u0D24\u0D4D\u0D2F\u0D47\u0D15 \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15." }
  },
  {
    id: "termux-install",
    track: "termux",
    category: "packages",
    command: "pkg install python -y",
    title: { en: "Install Python in Termux", ml: "Termux-\u0D7D Python \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: { en: "Install the Python 3 interpreter and pip package manager.", ml: "Python 3 \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D2A\u0D4D\u0D30\u0D3F\u0D31\u0D4D\u0D31\u0D31\u0D41\u0D02 pip \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D4D \u0D2E\u0D3E\u0D28\u0D47\u0D1C\u0D31\u0D41\u0D02 \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Termux ships its own Python build. Install Python packages with pip inside Termux rather than copying wheels from a PC.",
      ml: "Termux-\u0D28\u0D4D \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 Python \u0D2C\u0D3F\u0D7D\u0D21\u0D4D \u0D09\u0D23\u0D4D\u0D1F\u0D4D. PC-\u0D2F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D wheel \u0D2A\u0D15\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2A\u0D15\u0D30\u0D02 Termux-\u0D7D pip \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15."
    },
    prerequisites: { en: "Updated package index (pkg update).", ml: "\u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D4D \u0D38\u0D42\u0D1A\u0D3F\u0D15 (pkg update)." },
    output: "Reading package lists... Done\nSetting up python (3.12.x) ...\n$ python --version\nPython 3.12.x",
    risks: { en: "Large download on mobile data; some native packages need extra build tools.", ml: "\u0D2E\u0D4A\u0D2C\u0D48\u0D7D \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D3F\u0D7D \u0D35\u0D32\u0D3F\u0D2F \u0D21\u0D57\u0D7A\u0D32\u0D4B\u0D21\u0D4D; \u0D1A\u0D3F\u0D32 \u0D28\u0D47\u0D31\u0D4D\u0D31\u0D40\u0D35\u0D4D \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D05\u0D27\u0D3F\u0D15 \u0D2C\u0D3F\u0D7D\u0D21\u0D4D \u0D1F\u0D42\u0D33\u0D41\u0D15\u0D7E \u0D35\u0D47\u0D23\u0D02." },
    undo: { en: "pkg uninstall python", ml: "pkg uninstall python" }
  },
  {
    id: "termux-storage",
    track: "termux",
    category: "setup",
    command: "termux-setup-storage",
    title: { en: "Grant shared storage access", ml: "\u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D31\u0D47\u0D1C\u0D4D \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Create ~/storage symlinks so Termux can read Downloads and shared folders.", ml: "~/storage \u0D38\u0D3F\u0D02\u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D41\u0D15\u0D7E \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D Downloads \u0D2A\u0D4B\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D2B\u0D4B\u0D7E\u0D21\u0D31\u0D41\u0D15\u0D7E \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Android sandboxes apps. This command triggers the system permission dialog and links shared storage into the Termux home directory.",
      ml: "Android \u0D06\u0D2A\u0D4D\u0D2A\u0D41\u0D15\u0D33\u0D46 \u0D38\u0D3E\u0D7B\u0D21\u0D4D\u0D2C\u0D4B\u0D15\u0D4D\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D08 \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D21\u0D2F\u0D32\u0D4B\u0D17\u0D4D \u0D15\u0D3E\u0D23\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D31\u0D47\u0D1C\u0D4D Termux \u0D39\u0D4B\u0D02 \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F\u0D2F\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41."
    },
    prerequisites: { en: "Termux app installed.", ml: "Termux \u0D06\u0D2A\u0D4D\u0D2A\u0D4D \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02." },
    output: "Storage symlinks created in ~/storage",
    risks: { en: "Grants Termux access to shared files; only install tools you trust.", ml: "Termux-\u0D28\u0D4D \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41; \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D1F\u0D42\u0D33\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15." },
    undo: { en: "Revoke the Files permission in Android app settings.", ml: "Android \u0D06\u0D2A\u0D4D\u0D2A\u0D4D \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D Files \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D31\u0D26\u0D4D\u0D26\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15." }
  },
  {
    id: "termux-git",
    track: "termux",
    category: "git",
    command: "git clone https://github.com/USER/REPO.git",
    title: { en: "Clone a Git repository", ml: "Git \u0D31\u0D3F\u0D2A\u0D4B\u0D38\u0D3F\u0D31\u0D4D\u0D31\u0D31\u0D3F \u0D15\u0D4D\u0D32\u0D4B\u0D7A \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: { en: "Download a public repository into a new local folder.", ml: "\u0D2A\u0D4A\u0D24\u0D41 \u0D31\u0D3F\u0D2A\u0D4B\u0D38\u0D3F\u0D31\u0D4D\u0D31\u0D31\u0D3F \u0D2A\u0D41\u0D24\u0D3F\u0D2F \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D2B\u0D4B\u0D7E\u0D21\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D21\u0D57\u0D7A\u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Clone copies the full history. Use HTTPS links on Termux; SSH needs a key pair created with ssh-keygen.",
      ml: "\u0D15\u0D4D\u0D32\u0D4B\u0D7A \u0D2E\u0D41\u0D34\u0D41\u0D35\u0D7B \u0D1A\u0D30\u0D3F\u0D24\u0D4D\u0D30\u0D35\u0D41\u0D02 \u0D2A\u0D15\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41. Termux-\u0D7D HTTPS \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D41\u0D15\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15; SSH-\u0D28\u0D4D ssh-keygen \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D15\u0D40 \u0D1C\u0D4B\u0D21\u0D3F \u0D35\u0D47\u0D23\u0D02."
    },
    prerequisites: { en: "pkg install git", ml: "pkg install git" },
    output: "Cloning into 'REPO'...\nremote: Enumerating objects: 120, done.\nReceiving objects: 100% (120/120), done.",
    risks: { en: "Cloning untrusted code is safe by itself, but never run scripts you have not reviewed.", ml: "\u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D15\u0D4B\u0D21\u0D4D \u0D15\u0D4D\u0D32\u0D4B\u0D7A \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D38\u0D4D\u0D35\u0D24\u0D47 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D23\u0D4D, \u0D2A\u0D15\u0D4D\u0D37\u0D47 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D4D\u0D24 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D." },
    undo: { en: "rm -rf REPO (only inside your own workspace).", ml: "rm -rf REPO (\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D\u0D38\u0D4D\u0D2A\u0D47\u0D38\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02)." }
  },
  {
    id: "termux-ssh",
    track: "termux",
    category: "ssh",
    command: 'ssh-keygen -t ed25519 -C "you@example.com"',
    title: { en: "Create an SSH key pair", ml: "SSH \u0D15\u0D40 \u0D1C\u0D4B\u0D21\u0D3F \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Generate a modern Ed25519 key for password-less, encrypted SSH login.", ml: "\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D4D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24, \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 SSH \u0D32\u0D4B\u0D17\u0D3F\u0D28\u0D3F\u0D28\u0D3E\u0D2F\u0D3F \u0D06\u0D27\u0D41\u0D28\u0D3F\u0D15 Ed25519 \u0D15\u0D40 \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "The private key stays on your device (~/.ssh/id_ed25519). Copy only the .pub file to the server with ssh-copy-id.",
      ml: "\u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D15\u0D40 \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D24\u0D28\u0D4D\u0D28\u0D46 \u0D28\u0D3F\u0D7D\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41 (~/.ssh/id_ed25519). .pub \u0D2B\u0D2F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 ssh-copy-id \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D15\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15."
    },
    prerequisites: { en: "pkg install openssh", ml: "pkg install openssh" },
    output: "Generating public/private ed25519 key pair.\nYour identification has been saved in /data/data/com.termux/files/home/.ssh/id_ed25519",
    risks: { en: "Never share the private key or commit it to Git.", ml: "\u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D15\u0D40 \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D30\u0D41\u0D24\u0D4D, Git-\u0D7D \u0D15\u0D2E\u0D4D\u0D2E\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D." },
    undo: { en: "Delete ~/.ssh/id_ed25519 and remove the public key from authorized_keys.", ml: "~/.ssh/id_ed25519 \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D3F authorized_keys-\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D2A\u0D2C\u0D4D\u0D32\u0D3F\u0D15\u0D4D \u0D15\u0D40 \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15." }
  },
  {
    id: "termux-python-venv",
    track: "termux",
    category: "python",
    command: "python -m venv .venv && source .venv/bin/activate",
    title: { en: "Create and activate a virtual environment", ml: "\u0D35\u0D46\u0D7C\u0D1A\u0D4D\u0D35\u0D7D \u0D0E\u0D7B\u0D35\u0D2F\u0D4B\u0D7A\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D06\u0D15\u0D4D\u0D1F\u0D3F\u0D35\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: { en: "Isolate project Python packages from the system interpreter.", ml: "\u0D2A\u0D4D\u0D30\u0D4B\u0D1C\u0D15\u0D4D\u0D1F\u0D4D \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D33\u0D46 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D2A\u0D4D\u0D30\u0D3F\u0D31\u0D4D\u0D31\u0D31\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D35\u0D47\u0D7C\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "The prompt shows (.venv) after activation. Install packages with pip inside it; deactivate returns to the system Python.",
      ml: "\u0D06\u0D15\u0D4D\u0D1F\u0D3F\u0D35\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3E\u0D7D \u0D2A\u0D4D\u0D30\u0D4B\u0D02\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D7D (.venv) \u0D15\u0D3E\u0D23\u0D3E\u0D02. \u0D05\u0D24\u0D3F\u0D28\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D pip \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15; deactivate \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D41\u0D31\u0D24\u0D4D\u0D24\u0D41\u0D35\u0D30\u0D3E\u0D02."
    },
    prerequisites: { en: "Python installed in Termux.", ml: "Termux-\u0D7D Python \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02." },
    output: "(.venv) ~ $",
    risks: { en: "Low risk; keep .venv out of Git.", ml: "\u0D1A\u0D46\u0D31\u0D3F\u0D2F \u0D05\u0D2A\u0D15\u0D1F\u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D24; .venv Git-\u0D7D \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D." },
    undo: { en: "deactivate then rm -rf .venv", ml: "deactivate \u0D36\u0D47\u0D37\u0D02 rm -rf .venv" }
  },
  {
    id: "termux-nmap-authorized",
    track: "termux",
    category: "networking",
    command: "nmap -sT -p 1-1024 192.168.1.10",
    title: { en: "Scan your own device (authorized only)", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D02 \u0D38\u0D4D\u0D15\u0D3E\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15 (\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33\u0D24\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02)" },
    purpose: {
      en: "List open TCP ports on a host you own or have written permission to test.",
      ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24\u0D2F\u0D41\u0D33\u0D4D\u0D33\u0D24\u0D4B \u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D02 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33\u0D24\u0D4B \u0D06\u0D2F \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D46 \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28 TCP \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
    },
    explanation: {
      en: "-sT uses a full TCP connect (works without root). Scanning devices you do not own is illegal in most countries.",
      ml: "-sT \u0D2A\u0D42\u0D7C\u0D23\u0D4D\u0D23 TCP \u0D15\u0D23\u0D15\u0D4D\u0D1F\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41 (\u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02). \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24\u0D2F\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D09\u0D2A\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D38\u0D4D\u0D15\u0D3E\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2E\u0D3F\u0D15\u0D4D\u0D15 \u0D30\u0D3E\u0D1C\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D32\u0D41\u0D02 \u0D28\u0D3F\u0D2F\u0D2E\u0D35\u0D3F\u0D30\u0D41\u0D26\u0D4D\u0D27\u0D2E\u0D3E\u0D23\u0D4D."
    },
    prerequisites: { en: "pkg install nmap and explicit authorization for the target.", ml: "pkg install nmap, \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D35\u0D4D\u0D2F\u0D15\u0D4D\u0D24\u0D2E\u0D3E\u0D2F \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F." },
    output: "PORT     STATE SERVICE\n22/tcp   open  ssh\n80/tcp   open  http\n443/tcp  open  https",
    risks: {
      en: "Port scans are logged and may be treated as hostile on networks you do not own. Only scan lab or owned hosts.",
      ml: "\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D15\u0D7E \u0D32\u0D4B\u0D17\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D02; \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46\u0D24\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D07\u0D24\u0D4D \u0D36\u0D24\u0D4D\u0D30\u0D41\u0D24\u0D3E\u0D2A\u0D30\u0D2E\u0D3E\u0D2F\u0D3F \u0D15\u0D23\u0D15\u0D4D\u0D15\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D02. \u0D32\u0D3E\u0D2C\u0D4D/\u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D38\u0D4D\u0D15\u0D3E\u0D7B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15."
    },
    undo: { en: "No system change; stop the scan with Ctrl+C.", ml: "\u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D2E\u0D3F\u0D32\u0D4D\u0D32; Ctrl+C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15." }
  },
  {
    id: "linux-navigation",
    track: "linux",
    category: "files",
    command: "ls -la",
    title: { en: "List files including hidden ones", ml: "\u0D2E\u0D31\u0D1E\u0D4D\u0D1E \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D09\u0D7E\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D46 \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: { en: "Show directory contents with permissions, owner, size and timestamps.", ml: "\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E, \u0D09\u0D1F\u0D2E, \u0D35\u0D32\u0D3F\u0D2A\u0D4D\u0D2A\u0D02, \u0D38\u0D2E\u0D2F\u0D02 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D4B\u0D1F\u0D46 \u0D21\u0D2F\u0D31\u0D15\u0D4D\u0D1F\u0D31\u0D3F \u0D09\u0D33\u0D4D\u0D33\u0D1F\u0D15\u0D4D\u0D15\u0D02 \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "-l is the long format and -a includes dotfiles such as .bashrc and .ssh.",
      ml: "-l \u0D35\u0D3F\u0D36\u0D26\u0D2E\u0D3E\u0D2F \u0D2B\u0D4B\u0D7C\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D4D, -a .bashrc, .ssh \u0D2A\u0D4B\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D21\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D\u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D09\u0D7E\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41."
    },
    prerequisites: { en: "A shell (Termux, Kali, or any Linux).", ml: "\u0D12\u0D30\u0D41 \u0D37\u0D46\u0D7D (Termux, Kali, \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D0F\u0D24\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D32\u0D41\u0D02 Linux)." },
    output: "drwxr-xr-x 2 user user 4096 Jan 10 10:00 Documents\n-rw------- 1 user user  220 Jan 10 09:58 .bash_history",
    risks: { en: "Read-only and safe.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02, \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D02." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "linux-permissions",
    track: "linux",
    category: "permissions",
    command: "chmod 640 notes.txt",
    title: { en: "Set precise file permissions", ml: "\u0D15\u0D43\u0D24\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D2B\u0D2F\u0D7D \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E \u0D38\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: { en: "Give the owner read/write and the group read-only access.", ml: "\u0D09\u0D1F\u0D2E\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D35\u0D3E\u0D2F\u0D28/\u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D, \u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D3F\u0D28\u0D4D \u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Digits are owner-group-other. 6 = read+write, 4 = read, 0 = none. chmod 600 is typical for private keys.",
      ml: "\u0D05\u0D15\u0D4D\u0D15\u0D19\u0D4D\u0D19\u0D7E \u0D09\u0D1F\u0D2E-\u0D17\u0D4D\u0D30\u0D42\u0D2A\u0D4D\u0D2A\u0D4D-\u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C \u0D0E\u0D28\u0D4D\u0D28 \u0D15\u0D4D\u0D30\u0D2E\u0D24\u0D4D\u0D24\u0D3F\u0D32\u0D3E\u0D23\u0D4D. 6 = \u0D35\u0D3E\u0D2F\u0D28+\u0D0E\u0D34\u0D41\u0D24\u0D4D\u0D24\u0D4D, 4 = \u0D35\u0D3E\u0D2F\u0D28, 0 = \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32. \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F \u0D15\u0D40\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 chmod 600."
    },
    prerequisites: { en: "Ownership of the file or sudo.", ml: "\u0D2B\u0D2F\u0D32\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D sudo." },
    output: "$ ls -l notes.txt\n-rw-r----- 1 user user 120 Jan 10 10:05 notes.txt",
    risks: { en: "chmod 777 exposes data to every local user; avoid it.", ml: "chmod 777 \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D24\u0D41\u0D31\u0D28\u0D4D\u0D28\u0D41\u0D15\u0D3E\u0D1F\u0D4D\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41; \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    undo: { en: "Restore the previous mode, e.g. chmod 644 notes.txt.", ml: "\u0D2E\u0D41\u0D7B\u0D2A\u0D24\u0D4D\u0D24\u0D46 \u0D2E\u0D4B\u0D21\u0D4D \u0D2A\u0D41\u0D28\u0D03\u0D38\u0D4D\u0D25\u0D3E\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D09\u0D26\u0D3E: chmod 644 notes.txt." }
  },
  {
    id: "linux-processes",
    track: "linux",
    category: "processes",
    command: "ps aux | grep -v grep | grep ssh",
    title: { en: "Find a running process safely", ml: "\u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D3E\u0D2F\u0D3F \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15" },
    purpose: { en: "List processes and filter for one by name.", ml: "\u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D41\u0D15\u0D7E \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D2A\u0D47\u0D30\u0D4D \u0D05\u0D28\u0D41\u0D38\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2B\u0D3F\u0D7D\u0D1F\u0D4D\u0D1F\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "ps aux shows every process; the grep -v grep part hides the grep process itself from the results.",
      ml: "ps aux \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D41\u0D15\u0D33\u0D41\u0D02 \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41; grep -v grep \u0D0E\u0D28\u0D4D\u0D28 \u0D2D\u0D3E\u0D17\u0D02 grep \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D4D \u0D2B\u0D32\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41."
    },
    prerequisites: { en: "Any Linux shell.", ml: "\u0D0F\u0D24\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D32\u0D41\u0D02 Linux \u0D37\u0D46\u0D7D." },
    output: "root 812 0.0 0.4 15432 5120 ? Ss 09:12 0:00 /usr/sbin/sshd -D",
    risks: { en: "Read-only; never kill a process you cannot identify.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02; \u0D24\u0D3F\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D31\u0D3F\u0D2F\u0D3E\u0D24\u0D4D\u0D24 \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D4D \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 kill \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "linux-systemd-status",
    track: "linux",
    category: "services",
    command: "systemctl status nginx --no-pager",
    title: { en: "Check a service status", ml: "\u0D12\u0D30\u0D41 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D28\u0D3F\u0D32 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "See whether a systemd unit is running and why it failed.", ml: "\u0D12\u0D30\u0D41 systemd \u0D2F\u0D42\u0D23\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41\u0D23\u0D4D\u0D1F\u0D4B, \u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F\u0D24\u0D4D \u0D0E\u0D28\u0D4D\u0D24\u0D41\u0D15\u0D4A\u0D23\u0D4D\u0D1F\u0D46\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D15\u0D3E\u0D23\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "The output includes recent journal lines, which usually contain the real error (permissions, port in use, config syntax).",
      ml: "\u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D3F\u0D7D \u0D38\u0D2E\u0D40\u0D2A\u0D15\u0D3E\u0D32 \u0D1C\u0D47\u0D23\u0D7D \u0D35\u0D30\u0D3F\u0D15\u0D7E \u0D09\u0D23\u0D4D\u0D1F\u0D4D; \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D2A\u0D3F\u0D36\u0D15\u0D4D (\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F, \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D24\u0D3F\u0D30\u0D15\u0D4D\u0D15\u0D4D, \u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D4D \u0D38\u0D3F\u0D28\u0D4D\u0D24\u0D3E\u0D15\u0D4D\u0D38\u0D4D) \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 \u0D05\u0D35\u0D3F\u0D1F\u0D46\u0D2F\u0D3E\u0D23\u0D4D."
    },
    prerequisites: { en: "systemd-based Linux and sudo for full detail.", ml: "systemd \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D2F Linux, \u0D35\u0D3F\u0D36\u0D26\u0D3E\u0D02\u0D36\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D sudo." },
    output: "\u25CF nginx.service - A high performance web server\n   Active: active (running) since Mon 10:02",
    risks: { en: "Read-only.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "linux-ufw",
    track: "linux",
    category: "firewall",
    command: "sudo ufw allow 22/tcp && sudo ufw enable",
    title: { en: "Enable a host firewall", ml: "\u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D15\u0D4D\u0D37\u0D2E\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Permit SSH before enabling the default deny firewall.", ml: "\u0D21\u0D3F\u0D2B\u0D4B\u0D7E\u0D1F\u0D4D\u0D1F\u0D4D \u0D28\u0D3F\u0D30\u0D4B\u0D27\u0D28 \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D SSH \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Order matters: enabling UFW without allowing SSH can lock you out of a remote server.",
      ml: "\u0D15\u0D4D\u0D30\u0D2E\u0D02 \u0D2A\u0D4D\u0D30\u0D27\u0D3E\u0D28\u0D2E\u0D3E\u0D23\u0D4D: SSH \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D46 UFW \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D2F\u0D3E\u0D7D \u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D2A\u0D41\u0D31\u0D24\u0D4D\u0D24\u0D3E\u0D15\u0D3E\u0D02."
    },
    prerequisites: { en: "Ubuntu/Debian host you administer.", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D7E \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 Ubuntu/Debian \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D." },
    output: "Rules updated\nFirewall is active and enabled on system startup",
    risks: { en: "Can disconnect remote sessions; verify SSH access first.", ml: "\u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D46\u0D37\u0D28\u0D41\u0D15\u0D7E \u0D35\u0D3F\u0D1A\u0D4D\u0D1B\u0D47\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02; \u0D06\u0D26\u0D4D\u0D2F\u0D02 SSH \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    undo: { en: "sudo ufw disable", ml: "sudo ufw disable" }
  },
  {
    id: "linux-ssh-hardening",
    track: "linux",
    category: "ssh",
    command: 'sudo sshd -T | grep -Ei "permitrootlogin|passwordauthentication"',
    title: { en: "Audit SSH server settings", ml: "SSH \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Print the effective sshd configuration without editing files.", ml: "\u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D0E\u0D21\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D46 \u0D2B\u0D32\u0D2A\u0D4D\u0D30\u0D26\u0D2E\u0D3E\u0D2F sshd \u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D31\u0D47\u0D37\u0D7B \u0D2A\u0D4D\u0D30\u0D26\u0D7C\u0D36\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Expected hardening: permitrootlogin no and passwordauthentication no with key-based login.",
      ml: "\u0D2A\u0D4D\u0D30\u0D24\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D39\u0D3E\u0D7C\u0D21\u0D28\u0D3F\u0D02\u0D17\u0D4D: permitrootlogin no, passwordauthentication no, \u0D15\u0D40 \u0D05\u0D1F\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D28 \u0D32\u0D4B\u0D17\u0D3F\u0D7B."
    },
    prerequisites: { en: "sudo access on the SSH server.", ml: "SSH \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D sudo \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D4D." },
    output: "permitrootlogin no\npasswordauthentication no",
    risks: { en: "Read-only audit.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "linux-logs",
    track: "linux",
    category: "logs",
    command: 'sudo journalctl -u ssh --since "1 hour ago" --no-pager',
    title: { en: "Review recent service logs", ml: "\u0D38\u0D2E\u0D40\u0D2A\u0D15\u0D3E\u0D32 \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Inspect the last hour of SSH events for failed logins or errors.", ml: "\u0D15\u0D34\u0D3F\u0D1E\u0D4D\u0D1E \u0D2E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D42\u0D31\u0D3F\u0D32\u0D46 SSH \u0D07\u0D35\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E\u2014\u0D2A\u0D30\u0D3E\u0D1C\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D4D\u0D1F \u0D32\u0D4B\u0D17\u0D3F\u0D28\u0D41\u0D15\u0D7E \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2A\u0D3F\u0D36\u0D15\u0D41\u0D15\u0D7E\u2014\u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: 'Look for "Failed password" bursts (brute force) and "Accepted publickey" entries (legitimate logins).',
      ml: '"Failed password" \u0D15\u0D42\u0D1F\u0D4D\u0D1F\u0D19\u0D4D\u0D19\u0D7E (\u0D2C\u0D4D\u0D30\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D2B\u0D4B\u0D34\u0D4D\u0D38\u0D4D), "Accepted publickey" \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 (\u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D2F \u0D32\u0D4B\u0D17\u0D3F\u0D7B) \u0D28\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D15.'
    },
    prerequisites: { en: "systemd journal and sudo.", ml: "systemd \u0D1C\u0D47\u0D23\u0D32\u0D41\u0D02 sudo-\u0D09\u0D02." },
    output: "sshd[2211]: Failed password for invalid user admin from 203.0.113.9 port 51422 ssh2",
    risks: { en: "Logs can contain IP addresses and usernames; treat them as sensitive.", ml: "\u0D32\u0D4B\u0D17\u0D41\u0D15\u0D33\u0D3F\u0D7D IP \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D43\u0D28\u0D3E\u0D2E\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D3E\u0D02; \u0D38\u0D02\u0D35\u0D47\u0D26\u0D28\u0D15\u0D4D\u0D37\u0D2E\u0D2E\u0D3E\u0D2F\u0D3F \u0D15\u0D3E\u0D23\u0D41\u0D15." },
    undo: { en: "Read-only.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02." }
  },
  {
    id: "net-ip-addr",
    track: "networking",
    category: "diagnostics",
    command: "ip addr show",
    title: { en: "Show interface addresses", ml: "\u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D2B\u0D47\u0D38\u0D4D \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D7E \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Display IPv4/IPv6 addresses and interface state.", ml: "IPv4/IPv6 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D02 \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D2B\u0D47\u0D38\u0D4D \u0D28\u0D3F\u0D32\u0D2F\u0D41\u0D02 \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "An address in 192.168.x, 10.x or 172.16-31.x is private and only routable inside your LAN.",
      ml: "192.168.x, 10.x, 172.16-31.x \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D3F\u0D32\u0D46 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D02 \u0D38\u0D4D\u0D35\u0D15\u0D3E\u0D30\u0D4D\u0D2F\u0D2E\u0D3E\u0D23\u0D4D, \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 LAN-\u0D28\u0D41\u0D33\u0D4D\u0D33\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02."
    },
    prerequisites: { en: "Linux with iproute2.", ml: "iproute2 \u0D09\u0D33\u0D4D\u0D33 Linux." },
    output: "2: wlan0: <BROADCAST,MULTICAST,UP> mtu 1500\n    inet 192.168.1.24/24 brd 192.168.1.255 scope global wlan0",
    risks: { en: "Read-only.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "net-dig",
    track: "networking",
    category: "dns",
    command: "dig +short example.com A",
    title: { en: "Resolve a domain name", ml: "\u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D3F\u0D7B \u0D28\u0D3E\u0D2E\u0D02 \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: { en: "Query DNS for the IPv4 address of a domain.", ml: "\u0D12\u0D30\u0D41 \u0D21\u0D4A\u0D2E\u0D46\u0D2F\u0D4D\u0D28\u0D3F\u0D28\u0D4D\u0D31\u0D46 IPv4 \u0D35\u0D3F\u0D32\u0D3E\u0D38\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D3E\u0D2F\u0D3F DNS \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "dig talks directly to a resolver. +short prints only the answer, which is convenient for scripts.",
      ml: "dig \u0D12\u0D30\u0D41 \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D31\u0D3F\u0D28\u0D4B\u0D1F\u0D4D \u0D28\u0D47\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D02\u0D38\u0D3E\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. +short \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D02 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D2A\u0D4D\u0D30\u0D3F\u0D28\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D38\u0D57\u0D15\u0D30\u0D4D\u0D2F\u0D02."
    },
    prerequisites: { en: "dig installed (dnsutils / bind-tools).", ml: "dig \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02 (dnsutils / bind-tools)." },
    output: "93.184.216.34",
    risks: { en: "Read-only external lookup; your resolver sees the query.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02, \u0D2C\u0D3E\u0D39\u0D4D\u0D2F \u0D32\u0D41\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D4D; \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D7C \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D02 \u0D15\u0D3E\u0D23\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "net-curl-headers",
    track: "networking",
    category: "http",
    command: "curl -sI https://example.com",
    title: { en: "Inspect HTTP response headers", ml: "HTTP \u0D31\u0D46\u0D38\u0D4D\u0D2A\u0D4B\u0D7A\u0D38\u0D4D \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Fetch only the response headers of a URL you are allowed to test.", ml: "\u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D05\u0D28\u0D41\u0D35\u0D3E\u0D26\u0D2E\u0D41\u0D33\u0D4D\u0D33 URL-\u0D28\u0D4D\u0D31\u0D46 \u0D31\u0D46\u0D38\u0D4D\u0D2A\u0D4B\u0D7A\u0D38\u0D4D \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D0E\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Look for Strict-Transport-Security, Content-Security-Policy and server version disclosure.",
      ml: "Strict-Transport-Security, Content-Security-Policy, \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D2A\u0D24\u0D3F\u0D2A\u0D4D\u0D2A\u0D4D \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D7D \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D28\u0D4B\u0D15\u0D4D\u0D15\u0D41\u0D15."
    },
    prerequisites: { en: "curl installed; authorization for non-public targets.", ml: "curl \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02; \u0D2A\u0D4A\u0D24\u0D41\u0D35\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F." },
    output: "HTTP/2 200\ncontent-type: text/html\nstrict-transport-security: max-age=31536000",
    risks: { en: "Requests are logged by the server; do not probe systems without permission.", ml: "\u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D15\u0D7E \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D32\u0D4B\u0D17\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D02; \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "net-traceroute",
    track: "networking",
    category: "diagnostics",
    command: "traceroute example.com",
    title: { en: "Trace the network path", ml: "\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D3E\u0D24 \u0D1F\u0D4D\u0D30\u0D47\u0D38\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: { en: "Show each router hop between you and a destination.", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D41\u0D02 \u0D07\u0D1F\u0D2F\u0D3F\u0D32\u0D46 \u0D13\u0D30\u0D4B \u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D7C \u0D39\u0D4B\u0D2A\u0D4D\u0D2A\u0D41\u0D02 \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "High latency or * entries indicate filtering or routing problems, not necessarily a broken destination.",
      ml: "\u0D09\u0D2F\u0D7C\u0D28\u0D4D\u0D28 \u0D32\u0D3E\u0D31\u0D4D\u0D31\u0D7B\u0D38\u0D3F\u0D2F\u0D4B * \u0D0E\u0D7B\u0D1F\u0D4D\u0D30\u0D3F\u0D15\u0D33\u0D4B \u0D2B\u0D3F\u0D7D\u0D1F\u0D4D\u0D1F\u0D31\u0D3F\u0D02\u0D17\u0D4D/\u0D31\u0D42\u0D1F\u0D4D\u0D1F\u0D3F\u0D02\u0D17\u0D4D \u0D2A\u0D4D\u0D30\u0D36\u0D4D\u0D28\u0D19\u0D4D\u0D19\u0D7E \u0D38\u0D42\u0D1A\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02; \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D02 \u0D24\u0D15\u0D7C\u0D28\u0D4D\u0D28\u0D41 \u0D0E\u0D28\u0D4D\u0D28\u0D4D \u0D05\u0D7C\u0D24\u0D4D\u0D25\u0D2E\u0D3F\u0D32\u0D4D\u0D32."
    },
    prerequisites: { en: "traceroute installed.", ml: "traceroute \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02." },
    output: "1  _gateway (192.168.1.1)  2.1 ms\n2  10.20.0.1 (10.20.0.1)  9.4 ms\n3  * * *",
    risks: { en: "Some networks treat traceroute as hostile; only run against permitted hosts.", ml: "\u0D1A\u0D3F\u0D32 \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D7E traceroute-\u0D28\u0D46 \u0D36\u0D24\u0D4D\u0D30\u0D41\u0D24\u0D3E\u0D2A\u0D30\u0D2E\u0D3E\u0D2F\u0D3F \u0D15\u0D3E\u0D23\u0D41\u0D28\u0D4D\u0D28\u0D41; \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D1A\u0D4D\u0D1A \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "net-tcpdump",
    track: "networking",
    category: "capture",
    command: "sudo tcpdump -i any -c 20 port 53",
    title: { en: "Capture a few DNS packets", ml: "\u0D15\u0D41\u0D31\u0D1A\u0D4D\u0D1A\u0D4D DNS \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D15\u0D4D\u0D2F\u0D3E\u0D2A\u0D4D\u0D1A\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15" },
    purpose: { en: "Collect the first 20 DNS packets on your own machine for troubleshooting.", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D2E\u0D46\u0D37\u0D40\u0D28\u0D3F\u0D7D \u0D2A\u0D4D\u0D30\u0D36\u0D4D\u0D28\u0D2A\u0D30\u0D3F\u0D39\u0D3E\u0D30\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D3E\u0D2F\u0D3F \u0D06\u0D26\u0D4D\u0D2F 20 DNS \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D36\u0D47\u0D16\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "-c 20 stops automatically, which prevents runaway capture files. Stop any time with Ctrl+C.",
      ml: "-c 20 \u0D38\u0D4D\u0D35\u0D2F\u0D02 \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D05\u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D24 \u0D15\u0D4D\u0D2F\u0D3E\u0D2A\u0D4D\u0D1A\u0D7C \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D0E\u0D2A\u0D4D\u0D2A\u0D4B\u0D7E \u0D35\u0D47\u0D23\u0D2E\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D32\u0D41\u0D02 Ctrl+C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D3E\u0D02."
    },
    prerequisites: { en: "sudo/root and a host you own.", ml: "sudo/root, \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D09\u0D1F\u0D2E\u0D38\u0D4D\u0D25\u0D24\u0D2F\u0D3F\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D39\u0D4B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D." },
    output: "10:02:11.204 IP 192.168.1.24.51234 > 1.1.1.1.53: A? example.com.",
    risks: {
      en: "Captures may include personal data; delete capture files after analysis and never capture others' traffic.",
      ml: "\u0D15\u0D4D\u0D2F\u0D3E\u0D2A\u0D4D\u0D1A\u0D31\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D35\u0D4D\u0D2F\u0D15\u0D4D\u0D24\u0D3F\u0D17\u0D24 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D3E\u0D02; \u0D35\u0D3F\u0D36\u0D15\u0D32\u0D28\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D36\u0D47\u0D37\u0D02 \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D2E\u0D31\u0D4D\u0D31\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D30\u0D41\u0D1F\u0D46 \u0D1F\u0D4D\u0D30\u0D3E\u0D2B\u0D3F\u0D15\u0D4D \u0D15\u0D4D\u0D2F\u0D3E\u0D2A\u0D4D\u0D1A\u0D7C \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D."
    },
    undo: { en: "Ctrl+C and delete any -w capture file.", ml: "Ctrl+C, -w \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D38\u0D43\u0D37\u0D4D\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A \u0D2B\u0D2F\u0D7D \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15." }
  },
  {
    id: "net-wifi-audit",
    track: "networking",
    category: "wifi",
    command: "sudo iw dev wlan0 link",
    title: { en: "Check your Wi-Fi security state", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 Wi-Fi \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D28\u0D3F\u0D32 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Show the connected SSID, signal and encryption details.", ml: "\u0D15\u0D23\u0D15\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 SSID, \u0D38\u0D3F\u0D17\u0D4D\u0D28\u0D7D, \u0D0E\u0D7B\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D37\u0D7B \u0D35\u0D3F\u0D35\u0D30\u0D19\u0D4D\u0D19\u0D7E \u0D15\u0D3E\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Prefer WPA2/WPA3. WEP or open networks expose traffic to anyone nearby.",
      ml: "WPA2/WPA3 \u0D24\u0D3F\u0D30\u0D1E\u0D4D\u0D1E\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D15. WEP \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D13\u0D2A\u0D4D\u0D2A\u0D7A \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D7E \u0D38\u0D2E\u0D40\u0D2A\u0D24\u0D4D\u0D24\u0D41\u0D33\u0D4D\u0D33\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D4D \u0D1F\u0D4D\u0D30\u0D3E\u0D2B\u0D3F\u0D15\u0D4D \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41."
    },
    prerequisites: { en: "Linux with wireless tools and root.", ml: "\u0D35\u0D2F\u0D7C\u0D32\u0D46\u0D38\u0D4D \u0D1F\u0D42\u0D33\u0D41\u0D15\u0D33\u0D41\u0D33\u0D4D\u0D33 Linux, root." },
    output: "Connected to 12:34:56:78:9a:bc (on wlan0)\n	SSID: HomeNet\n	signal: -52 dBm",
    risks: { en: "Read-only.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "web-curl-post",
    track: "web",
    category: "http",
    command: `curl -s -X POST https://example.com/api/login -H 'Content-Type: application/json' -d '{"email":"demo@example.com","password":"test-only"}'`,
    title: { en: "Send a JSON POST request", ml: "JSON POST \u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28 \u0D05\u0D2F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Exercise your own API endpoint and inspect the JSON response.", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 API \u0D0E\u0D7B\u0D21\u0D4D\u0D2A\u0D4B\u0D2F\u0D3F\u0D28\u0D4D\u0D31\u0D4D \u0D2A\u0D30\u0D40\u0D15\u0D4D\u0D37\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D JSON \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Only use throwaway test credentials. Never paste real passwords into shell history on shared machines.",
      ml: "\u0D35\u0D32\u0D3F\u0D1A\u0D4D\u0D1A\u0D46\u0D31\u0D3F\u0D2F\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D2E\u0D46\u0D37\u0D40\u0D28\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D2F\u0D25\u0D3E\u0D7C\u0D24\u0D4D\u0D25 \u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D15\u0D7E \u0D37\u0D46\u0D7D \u0D39\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D31\u0D3F\u0D2F\u0D3F\u0D7D \u0D07\u0D1F\u0D30\u0D41\u0D24\u0D4D."
    },
    prerequisites: { en: "curl; authorization for non-public targets.", ml: "curl; \u0D2A\u0D4A\u0D24\u0D41\u0D35\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F." },
    output: '{"ok":false,"error":"invalid_credentials"}',
    risks: { en: "Credentials in shell history; use an env var or a file with restricted permissions.", ml: "\u0D37\u0D46\u0D7D \u0D39\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D31\u0D3F\u0D2F\u0D3F\u0D7D \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D32\u0D41\u0D15\u0D7E; env \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D7E \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D24 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D2B\u0D2F\u0D7D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    undo: { en: "Clear history entries containing secrets (history -d N).", ml: "\u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E \u0D05\u0D1F\u0D19\u0D4D\u0D19\u0D3F\u0D2F \u0D39\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D31\u0D3F \u0D0E\u0D7B\u0D1F\u0D4D\u0D30\u0D3F\u0D15\u0D7E \u0D28\u0D40\u0D15\u0D4D\u0D15\u0D41\u0D15 (history -d N)." }
  },
  {
    id: "web-security-headers",
    track: "web",
    category: "headers",
    command: "curl -sI https://your-site.example | grep -i -E 'content-security-policy|strict-transport|x-frame|referrer'",
    title: { en: "Audit your security headers", ml: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D39\u0D46\u0D21\u0D31\u0D41\u0D15\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15" },
    purpose: { en: "Verify CSP, HSTS, X-Frame-Options and Referrer-Policy are present.", ml: "CSP, HSTS, X-Frame-Options, Referrer-Policy \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D09\u0D23\u0D4D\u0D1F\u0D46\u0D28\u0D4D\u0D28\u0D4D \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Missing CSP allows injected script execution; missing HSTS permits downgrade to plain HTTP.",
      ml: "CSP \u0D07\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02; HSTS \u0D07\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 HTTP-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D24\u0D30\u0D02\u0D24\u0D3E\u0D34\u0D4D\u0D24\u0D4D\u0D24\u0D3E\u0D02."
    },
    prerequisites: { en: "Your own site or written authorization.", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D38\u0D48\u0D31\u0D4D\u0D31\u0D4D \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F." },
    output: "content-security-policy: default-src 'self'\nstrict-transport-security: max-age=31536000",
    risks: { en: "Read-only.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  },
  {
    id: "web-nuclei-lab",
    track: "web",
    category: "testing",
    command: "nuclei -u https://lab.example.internal -severity low,medium,high",
    title: { en: "Template-based checks on an authorized lab", ml: "\u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D32\u0D3E\u0D2C\u0D3F\u0D7D \u0D1F\u0D46\u0D02\u0D2A\u0D4D\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28\u0D15\u0D7E" },
    purpose: { en: "Run non-destructive template checks against a system you are authorized to test.", ml: "\u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D28\u0D36\u0D40\u0D15\u0D30\u0D23\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D1F\u0D46\u0D02\u0D2A\u0D4D\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28\u0D15\u0D7E \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "Nuclei checks known misconfigurations. It is not a substitute for a scoped penetration test and must never be pointed at third parties.",
      ml: "Nuclei \u0D05\u0D31\u0D3F\u0D2F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D28\u0D4D\u0D28 \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D2F \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D23\u0D19\u0D4D\u0D19\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D2A\u0D46\u0D7B\u0D1F\u0D46\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D4D \u0D2A\u0D15\u0D30\u0D2E\u0D32\u0D4D\u0D32, \u0D2E\u0D42\u0D28\u0D4D\u0D28\u0D3E\u0D02 \u0D15\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D33\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D."
    },
    prerequisites: { en: "Nuclei installed and a written scope.", ml: "Nuclei \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02, \u0D30\u0D47\u0D16\u0D3E\u0D2E\u0D42\u0D32\u0D2E\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D4D\u0D15\u0D4B\u0D2A\u0D4D\u0D2A\u0D4D." },
    output: "[high] exposed-panels: Exposed admin panel at https://lab.example.internal/admin",
    risks: { en: "Can trigger alerts and is illegal without authorization.", ml: "\u0D05\u0D32\u0D47\u0D7C\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D02, \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D28\u0D3F\u0D2F\u0D2E\u0D35\u0D3F\u0D30\u0D41\u0D26\u0D4D\u0D27\u0D2E\u0D3E\u0D23\u0D4D." },
    undo: { en: "No target change; report findings instead of exploiting them.", ml: "\u0D32\u0D15\u0D4D\u0D37\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D2E\u0D3F\u0D32\u0D4D\u0D32; \u0D1A\u0D42\u0D37\u0D23\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D24\u0D46 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D32\u0D41\u0D15\u0D7E \u0D31\u0D3F\u0D2A\u0D4D\u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15." }
  },
  {
    id: "web-owasp-check",
    track: "web",
    category: "code",
    command: 'grep -rn "innerHTML" src/ | head -20',
    title: { en: "Find risky DOM sinks in your code", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D15\u0D4B\u0D21\u0D3F\u0D32\u0D46 \u0D05\u0D2A\u0D15\u0D1F\u0D15\u0D30\u0D2E\u0D3E\u0D2F DOM \u0D38\u0D3F\u0D19\u0D4D\u0D15\u0D41\u0D15\u0D7E \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D15" },
    purpose: { en: "Locate direct HTML injection points that can lead to XSS.", ml: "XSS-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D28\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D28\u0D47\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D33\u0D4D\u0D33 HTML \u0D07\u0D7B\u0D1C\u0D15\u0D4D\u0D37\u0D7B \u0D2A\u0D4B\u0D2F\u0D3F\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    explanation: {
      en: "innerHTML and dangerouslySetInnerHTML bypass escaping. Prefer textContent or a sanitizer such as DOMPurify.",
      ml: "innerHTML, dangerouslySetInnerHTML \u0D0E\u0D38\u0D4D\u0D15\u0D47\u0D2A\u0D4D\u0D2A\u0D3F\u0D02\u0D17\u0D4D \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41. textContent \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D DOMPurify \u0D2A\u0D4B\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D3E\u0D28\u0D3F\u0D31\u0D4D\u0D31\u0D48\u0D38\u0D7C \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
    },
    prerequisites: { en: "Your own source tree.", ml: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D38\u0D4B\u0D34\u0D4D\u0D38\u0D4D \u0D1F\u0D4D\u0D30\u0D40." },
    output: "src/components/Profile.tsx:42:  <div dangerouslySetInnerHTML={{ __html: bio }} />",
    risks: { en: "Read-only.", ml: "\u0D35\u0D3E\u0D2F\u0D28 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02." },
    undo: { en: "Nothing to undo.", ml: "\u0D2A\u0D34\u0D2F\u0D2A\u0D1F\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D2E\u0D3F\u0D32\u0D4D\u0D32." }
  }
];
var TROUBLESHOOTING = [
  {
    id: "termux-package-not-found",
    track: "termux",
    symptom: { en: "E: Unable to locate package", ml: "E: Unable to locate package" },
    cause: {
      en: "The package index is stale, or the repository mirror is unreachable.",
      ml: "\u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D47\u0D1C\u0D4D \u0D38\u0D42\u0D1A\u0D3F\u0D15 \u0D2A\u0D34\u0D2F\u0D24\u0D3E\u0D23\u0D4D, \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D31\u0D3F\u0D2A\u0D4B\u0D38\u0D3F\u0D31\u0D4D\u0D31\u0D31\u0D3F \u0D2E\u0D3F\u0D31\u0D7C \u0D32\u0D2D\u0D4D\u0D2F\u0D2E\u0D32\u0D4D\u0D32."
    },
    fix: {
      en: "Update the index and switch to a working mirror, then retry the install.",
      ml: "\u0D38\u0D42\u0D1A\u0D3F\u0D15 \u0D05\u0D2A\u0D4D\u0D21\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D2E\u0D3F\u0D31\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D3E\u0D31\u0D3F \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15."
    },
    commands: ["pkg update", "termux-change-repo", "pkg install <package> -y"]
  },
  {
    id: "termux-permission-denied",
    track: "termux",
    category: "permissions",
    symptom: { en: "Permission denied when writing to /storage/emulated/0", ml: "/storage/emulated/0-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D0E\u0D34\u0D41\u0D24\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E Permission denied" },
    cause: { en: "Shared storage permission was never granted to Termux.", ml: "Termux-\u0D28\u0D4D \u0D2A\u0D19\u0D4D\u0D15\u0D3F\u0D1F\u0D4D\u0D1F \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D31\u0D47\u0D1C\u0D4D \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F \u0D28\u0D7D\u0D15\u0D3F\u0D2F\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32." },
    fix: { en: "Run termux-setup-storage and accept the Android dialog, then use ~/storage/shared.", ml: "termux-setup-storage \u0D13\u0D1F\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D Android \u0D21\u0D2F\u0D32\u0D4B\u0D17\u0D4D \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D ~/storage/shared \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    commands: ["termux-setup-storage", "ls ~/storage/shared"]
  },
  {
    id: "linux-port-in-use",
    track: "linux",
    symptom: { en: "bind: address already in use", ml: "bind: address already in use" },
    cause: { en: "Another process already listens on that port.", ml: "\u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D30\u0D41 \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D4D \u0D06 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D7D \u0D15\u0D47\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    fix: { en: "Identify the listener, then stop it or choose another port.", ml: "\u0D15\u0D47\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D2A\u0D4D\u0D30\u0D4B\u0D38\u0D38\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D30\u0D41 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D4D \u0D24\u0D3F\u0D30\u0D1E\u0D4D\u0D1E\u0D46\u0D1F\u0D41\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    commands: ["sudo ss -ltnp | grep :3000", "sudo kill <PID>"]
  },
  {
    id: "linux-ssh-refused",
    track: "linux",
    symptom: { en: "ssh: connect to host port 22: Connection refused", ml: "ssh: connect to host port 22: Connection refused" },
    cause: { en: "sshd is stopped, listening on another port, or blocked by a firewall.", ml: "sshd \u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D2E\u0D31\u0D4D\u0D31\u0D4A\u0D30\u0D41 \u0D2A\u0D4B\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D7D \u0D15\u0D47\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41, \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2B\u0D2F\u0D7C\u0D35\u0D3E\u0D7E \u0D24\u0D1F\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    fix: { en: "Check the service state and the listening socket from console access.", ml: "\u0D15\u0D7A\u0D38\u0D4B\u0D7E \u0D06\u0D15\u0D4D\u0D38\u0D38\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D38\u0D7C\u0D35\u0D40\u0D38\u0D4D \u0D28\u0D3F\u0D32\u0D2F\u0D41\u0D02 \u0D32\u0D3F\u0D38\u0D23\u0D3F\u0D02\u0D17\u0D4D \u0D38\u0D4B\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D41\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    commands: ["systemctl status ssh", "sudo ss -ltnp | grep :22", "sudo ufw status"]
  },
  {
    id: "net-dns-failure",
    track: "networking",
    symptom: { en: "Temporary failure in name resolution", ml: "Temporary failure in name resolution" },
    cause: { en: "The DNS resolver is unreachable or misconfigured.", ml: "DNS \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D7C \u0D32\u0D2D\u0D4D\u0D2F\u0D2E\u0D32\u0D4D\u0D32 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D24\u0D46\u0D31\u0D4D\u0D31\u0D3E\u0D2F\u0D3F \u0D15\u0D4D\u0D30\u0D2E\u0D40\u0D15\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41." },
    fix: { en: "Test resolution against a public resolver, then fix resolv.conf or the DHCP-provided DNS.", ml: "\u0D2A\u0D4A\u0D24\u0D41 \u0D31\u0D3F\u0D38\u0D4B\u0D7E\u0D35\u0D31\u0D3F\u0D7D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D resolv.conf \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D DHCP DNS \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    commands: ["dig @1.1.1.1 example.com", "cat /etc/resolv.conf"]
  },
  {
    id: "net-high-latency",
    track: "networking",
    symptom: { en: "Slow responses and packet loss", ml: "\u0D2E\u0D28\u0D4D\u0D26\u0D17\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4D\u0D30\u0D24\u0D3F\u0D15\u0D30\u0D23\u0D35\u0D41\u0D02 \u0D2A\u0D3E\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D28\u0D37\u0D4D\u0D1F\u0D35\u0D41\u0D02" },
    cause: { en: "Congestion, a weak Wi-Fi signal, or a failing upstream link.", ml: "\u0D24\u0D3F\u0D30\u0D15\u0D4D\u0D15\u0D4D, \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D2E\u0D3E\u0D2F Wi-Fi \u0D38\u0D3F\u0D17\u0D4D\u0D28\u0D7D, \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2E\u0D4B\u0D36\u0D02 \u0D05\u0D2A\u0D4D\u200C\u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D40\u0D02 \u0D32\u0D3F\u0D19\u0D4D\u0D15\u0D4D." },
    fix: { en: "Measure loss to the gateway and to the internet separately, then test on Ethernet.", ml: "\u0D17\u0D47\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D47\u0D2F\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D07\u0D28\u0D4D\u0D31\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D28\u0D37\u0D4D\u0D1F\u0D02 \u0D35\u0D46\u0D35\u0D4D\u0D35\u0D47\u0D31\u0D46 \u0D05\u0D33\u0D28\u0D4D\u0D28\u0D4D \u0D08\u0D24\u0D7C\u0D28\u0D46\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15." },
    commands: ["ping -c 10 192.168.1.1", "ping -c 10 1.1.1.1", "iw dev wlan0 link"]
  }
];

// server/routes/learning.ts
var learningRouter = Router5();
async function courseProgress(userId, courseId) {
  const total = await scalar(`SELECT COUNT(*) AS c FROM lessons WHERE course_id = ? AND published = 1`, [courseId]);
  const done = await scalar(
    `SELECT COUNT(*) AS c FROM learning_progress WHERE user_id = ? AND course_id = ? AND status = 'completed'`,
    [userId, courseId]
  );
  const best = await one(
    `SELECT MAX(score) AS score, MAX(passed) AS passed FROM quiz_attempts WHERE user_id = ? AND course_id = ?`,
    [userId, courseId]
  );
  return {
    lessonsTotal: total,
    lessonsDone: done,
    percent: total > 0 ? Math.round(done / total * 100) : 0,
    bestScore: best?.score === null || best?.score === void 0 ? null : Number(best.score),
    quizPassed: Number(best?.passed ?? 0) === 1
  };
}
learningRouter.get("/courses", requireAuth, async (req, res, next) => {
  try {
    const courses = await all(
      `SELECT id, slug, level, title_en, title_ml, summary_en, summary_ml, icon, order_index
       FROM courses WHERE published = 1 ORDER BY order_index ASC`
    );
    const enriched = [];
    for (const course of courses) {
      const modules = await scalar(`SELECT COUNT(*) AS c FROM modules WHERE course_id = ?`, [course.id]);
      const lessons = await scalar(`SELECT COUNT(*) AS c FROM lessons WHERE course_id = ? AND published = 1`, [course.id]);
      enriched.push({
        id: course.id,
        slug: course.slug,
        level: course.level,
        titleEn: course.title_en,
        titleMl: course.title_ml,
        summaryEn: course.summary_en,
        summaryMl: course.summary_ml,
        icon: course.icon,
        modules,
        lessons,
        progress: await courseProgress(req.user.id, course.id)
      });
    }
    res.json({ courses: enriched });
  } catch (error) {
    next(error);
  }
});
learningRouter.get("/courses/:slug", requireAuth, async (req, res, next) => {
  try {
    const course = await one(`SELECT * FROM courses WHERE slug = ? AND published = 1`, [String(req.params.slug)]);
    if (!course) {
      throw new HttpError(404, "course_not_found", "Course not found.", "\u0D15\u0D4B\u0D34\u0D4D\u200C\u0D38\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const modules = await all(
      `SELECT id, title_en, title_ml, summary_en, summary_ml, order_index FROM modules WHERE course_id = ? ORDER BY order_index ASC`,
      [course.id]
    );
    const lessons = await all(
      `SELECT * FROM lessons WHERE course_id = ? AND published = 1 ORDER BY order_index ASC`,
      [course.id]
    );
    const progressRows = await all(
      `SELECT lesson_id, status FROM learning_progress WHERE user_id = ? AND course_id = ?`,
      [req.user.id, course.id]
    );
    const doneSet = new Set(progressRows.filter((p) => p.status === "completed").map((p) => p.lesson_id));
    const quiz = await one(
      `SELECT id, title_en, title_ml, pass_score FROM quizzes WHERE course_id = ? AND kind = 'final' LIMIT 1`,
      [course.id]
    );
    const questionCount = quiz ? await scalar(`SELECT COUNT(*) AS c FROM questions WHERE quiz_id = ?`, [quiz.id]) : 0;
    const certificate = await one(
      `SELECT id, code, score, issued_at FROM certificates WHERE user_id = ? AND course_id = ? LIMIT 1`,
      [req.user.id, course.id]
    );
    res.json({
      course: {
        id: course.id,
        slug: course.slug,
        level: course.level,
        titleEn: course.title_en,
        titleMl: course.title_ml,
        summaryEn: course.summary_en,
        summaryMl: course.summary_ml,
        icon: course.icon
      },
      progress: await courseProgress(req.user.id, course.id),
      modules: modules.map((m) => ({
        id: String(m.id),
        titleEn: String(m.title_en),
        titleMl: String(m.title_ml),
        summaryEn: str(m.summary_en, 400),
        summaryMl: str(m.summary_ml, 400),
        lessons: lessons.filter((l) => l.module_id === m.id).map((l) => ({
          id: l.id,
          slug: l.slug,
          titleEn: l.title_en,
          titleMl: l.title_ml,
          minutes: Number(l.minutes),
          completed: doneSet.has(l.id)
        }))
      })),
      quiz: quiz ? {
        id: String(quiz.id),
        titleEn: String(quiz.title_en),
        titleMl: String(quiz.title_ml),
        passScore: Number(quiz.pass_score),
        questions: questionCount
      } : null,
      certificate: certificate ? { id: String(certificate.id), code: String(certificate.code), score: Number(certificate.score), issuedAt: String(certificate.issued_at) } : null
    });
  } catch (error) {
    next(error);
  }
});
learningRouter.get("/lessons/:id", requireAuth, async (req, res, next) => {
  try {
    const lesson = await one(`SELECT * FROM lessons WHERE id = ? AND published = 1`, [String(req.params.id)]);
    if (!lesson) {
      throw new HttpError(404, "lesson_not_found", "Lesson not found.", "\u0D2A\u0D3E\u0D20\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const progress = await one(
      `SELECT status, completed_at FROM learning_progress WHERE user_id = ? AND lesson_id = ?`,
      [req.user.id, lesson.id]
    );
    const siblings = await all(
      `SELECT id, title_en, title_ml, order_index FROM lessons WHERE course_id = ? AND published = 1 ORDER BY order_index ASC`,
      [lesson.course_id]
    );
    const index = siblings.findIndex((s) => s.id === lesson.id);
    res.json({
      lesson: {
        id: lesson.id,
        courseId: lesson.course_id,
        slug: lesson.slug,
        titleEn: lesson.title_en,
        titleMl: lesson.title_ml,
        objectivesEn: lesson.objectives_en,
        objectivesMl: lesson.objectives_ml,
        contentEn: lesson.content_en,
        contentMl: lesson.content_ml,
        exerciseEn: lesson.exercise_en,
        exerciseMl: lesson.exercise_ml,
        revisionEn: lesson.revision_en,
        revisionMl: lesson.revision_ml,
        minutes: Number(lesson.minutes)
      },
      completed: progress?.status === "completed",
      completedAt: progress?.completed_at ?? null,
      previous: index > 0 ? { id: siblings[index - 1].id, titleEn: siblings[index - 1].title_en, titleMl: siblings[index - 1].title_ml } : null,
      next: index >= 0 && index < siblings.length - 1 ? { id: siblings[index + 1].id, titleEn: siblings[index + 1].title_en, titleMl: siblings[index + 1].title_ml } : null
    });
  } catch (error) {
    next(error);
  }
});
learningRouter.post("/lessons/:id/complete", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const lesson = await one(`SELECT * FROM lessons WHERE id = ?`, [String(req.params.id)]);
    if (!lesson) {
      throw new HttpError(404, "lesson_not_found", "Lesson not found.", "\u0D2A\u0D3E\u0D20\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const completed = req.body?.completed !== false;
    const now = nowIso();
    const existing = await one(
      `SELECT id FROM learning_progress WHERE user_id = ? AND lesson_id = ?`,
      [req.user.id, lesson.id]
    );
    if (existing) {
      await run(`UPDATE learning_progress SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?`, [
        completed ? "completed" : "in_progress",
        completed ? now : null,
        now,
        existing.id
      ]);
    } else {
      await run(
        `INSERT INTO learning_progress (id, user_id, course_id, lesson_id, status, completed_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [uid(), req.user.id, lesson.course_id, lesson.id, completed ? "completed" : "in_progress", completed ? now : null, now]
      );
    }
    res.json({ ok: true, progress: await courseProgress(req.user.id, lesson.course_id) });
  } catch (error) {
    next(error);
  }
});
learningRouter.get("/progress", requireAuth, async (req, res, next) => {
  try {
    const courses = await all(
      `SELECT id, slug, level, title_en, title_ml, summary_en, summary_ml, icon, order_index FROM courses WHERE published = 1 ORDER BY order_index ASC`
    );
    const out = [];
    for (const course of courses) {
      out.push({
        courseId: course.id,
        slug: course.slug,
        level: course.level,
        titleEn: course.title_en,
        titleMl: course.title_ml,
        icon: course.icon,
        ...await courseProgress(req.user.id, course.id)
      });
    }
    const certificates = await all(
      `SELECT c.id, c.code, c.score, c.issued_at, co.title_en, co.title_ml, co.slug
       FROM certificates c JOIN courses co ON co.id = c.course_id
       WHERE c.user_id = ? ORDER BY c.issued_at DESC`,
      [req.user.id]
    );
    const attempts = await all(
      `SELECT a.id, a.score, a.total, a.passed, a.created_at, q.title_en, q.title_ml
       FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id
       WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT 20`,
      [req.user.id]
    );
    res.json({
      courses: out,
      certificates: certificates.map((c) => ({
        id: String(c.id),
        code: String(c.code),
        score: Number(c.score),
        issuedAt: String(c.issued_at),
        courseTitleEn: String(c.title_en),
        courseTitleMl: String(c.title_ml),
        courseSlug: String(c.slug)
      })),
      attempts: attempts.map((a) => ({
        id: String(a.id),
        score: Number(a.score),
        total: Number(a.total),
        passed: Number(a.passed) === 1,
        createdAt: String(a.created_at),
        quizTitleEn: String(a.title_en),
        quizTitleMl: String(a.title_ml)
      }))
    });
  } catch (error) {
    next(error);
  }
});
learningRouter.get("/courses/:slug/quiz", requireAuth, async (req, res, next) => {
  try {
    const course = await one(`SELECT * FROM courses WHERE slug = ? AND published = 1`, [String(req.params.slug)]);
    if (!course) {
      throw new HttpError(404, "course_not_found", "Course not found.", "\u0D15\u0D4B\u0D34\u0D4D\u200C\u0D38\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const quiz = await one(
      `SELECT id, title_en, title_ml, pass_score FROM quizzes WHERE course_id = ? AND kind = 'final' LIMIT 1`,
      [course.id]
    );
    if (!quiz) {
      throw new HttpError(404, "quiz_not_found", "This course has no final assessment yet.", "\u0D08 \u0D15\u0D4B\u0D34\u0D4D\u200C\u0D38\u0D3F\u0D28\u0D4D \u0D07\u0D24\u0D41\u0D35\u0D30\u0D46 \u0D05\u0D28\u0D4D\u0D24\u0D3F\u0D2E \u0D2A\u0D30\u0D40\u0D15\u0D4D\u0D37\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const questions = await all(
      `SELECT id, prompt_en, prompt_ml, options_en, options_ml, order_index FROM questions WHERE quiz_id = ? ORDER BY order_index ASC`,
      [quiz.id]
    );
    res.json({
      quiz: {
        id: String(quiz.id),
        titleEn: String(quiz.title_en),
        titleMl: String(quiz.title_ml),
        passScore: Number(quiz.pass_score),
        courseSlug: course.slug,
        courseTitleEn: course.title_en,
        courseTitleMl: course.title_ml,
        questions: questions.map((q) => ({
          id: String(q.id),
          promptEn: String(q.prompt_en),
          promptMl: String(q.prompt_ml),
          optionsEn: parseJson(q.options_en, []),
          optionsMl: parseJson(q.options_ml, [])
        }))
      }
    });
  } catch (error) {
    next(error);
  }
});
learningRouter.post("/quiz/:id/submit", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const quiz = await one(`SELECT * FROM quizzes WHERE id = ?`, [String(req.params.id)]);
    if (!quiz) {
      throw new HttpError(404, "quiz_not_found", "Quiz not found.", "\u0D15\u0D4D\u0D35\u0D3F\u0D38\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const questions = await all(
      `SELECT id, prompt_en, prompt_ml, options_en, options_ml, correct_index, explanation_en, explanation_ml
       FROM questions WHERE quiz_id = ? ORDER BY order_index ASC`,
      [quiz.id]
    );
    const answersRaw = Array.isArray(req.body?.answers) ? req.body.answers : [];
    if (answersRaw.length !== questions.length) {
      throw badRequest(
        "answers_required",
        "Answer every question before submitting.",
        "\u0D38\u0D2E\u0D7C\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3F\u0D28\u0D4D \u0D2E\u0D41\u0D2E\u0D4D\u0D2A\u0D4D \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D1A\u0D4B\u0D26\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D09\u0D24\u0D4D\u0D24\u0D30\u0D02 \u0D28\u0D7D\u0D15\u0D41\u0D15."
      );
    }
    const answers = answersRaw.map((value) => toInt(value, -1, -1, 10));
    let correct = 0;
    const review = questions.map((q, index) => {
      const chosen = answers[index];
      const isCorrect = chosen === Number(q.correct_index);
      if (isCorrect) correct += 1;
      return {
        questionId: String(q.id),
        chosen,
        correctIndex: Number(q.correct_index),
        correct: isCorrect,
        explanationEn: String(q.explanation_en ?? ""),
        explanationMl: String(q.explanation_ml ?? "")
      };
    });
    const total = questions.length;
    const score = total > 0 ? Math.round(correct / total * 100) : 0;
    const passed = score >= Number(quiz.pass_score);
    const now = nowIso();
    await run(
      `INSERT INTO quiz_attempts (id, quiz_id, user_id, course_id, score, total, passed, answers, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uid(), quiz.id, req.user.id, quiz.course_id, score, total, passed ? 1 : 0, JSON.stringify(answers), now]
    );
    let certificate = null;
    const courseId = String(quiz.course_id ?? "");
    if (passed && courseId) {
      const progress = await courseProgress(req.user.id, courseId);
      if (progress.lessonsDone >= progress.lessonsTotal && progress.lessonsTotal > 0) {
        const existing = await one(
          `SELECT id, code, score, issued_at FROM certificates WHERE user_id = ? AND course_id = ?`,
          [req.user.id, courseId]
        );
        if (existing) {
          if (score > Number(existing.score)) {
            await run(`UPDATE certificates SET score = ? WHERE id = ?`, [score, existing.id]);
          }
          certificate = {
            id: String(existing.id),
            code: String(existing.code),
            score: Math.max(score, Number(existing.score)),
            issuedAt: String(existing.issued_at)
          };
        } else {
          const id = uid();
          const code = `MJ-${randomToken(6).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}`;
          await run(
            `INSERT INTO certificates (id, user_id, course_id, code, score, issued_at) VALUES (?, ?, ?, ?, ?, ?)`,
            [id, req.user.id, courseId, code, score, now]
          );
          certificate = { id, code, score, issuedAt: now };
        }
        await audit({
          actorId: req.user.id,
          actorEmail: req.user.email,
          action: "learning.certificate_issued",
          targetType: "course",
          targetId: courseId,
          meta: { score },
          ip: clientIp(req)
        });
      }
    }
    res.json({
      score,
      total,
      correct,
      passed,
      passScore: Number(quiz.pass_score),
      review,
      certificate,
      lessonsRemaining: passed ? Math.max(0, (await courseProgress(req.user.id, courseId)).lessonsTotal - (await courseProgress(req.user.id, courseId)).lessonsDone) : null
    });
  } catch (error) {
    next(error);
  }
});
learningRouter.get("/certificates/:id", requireAuth, async (req, res, next) => {
  try {
    const row = await one(
      `SELECT c.id, c.code, c.score, c.issued_at, co.title_en, co.title_ml, co.level
       FROM certificates c JOIN courses co ON co.id = c.course_id
       WHERE c.id = ? AND c.user_id = ?`,
      [String(req.params.id), req.user.id]
    );
    if (!row) {
      throw new HttpError(404, "certificate_not_found", "Certificate not found.", "\u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    res.json({
      certificate: {
        id: String(row.id),
        code: String(row.code),
        score: Number(row.score),
        issuedAt: String(row.issued_at),
        courseTitleEn: String(row.title_en),
        courseTitleMl: String(row.title_ml),
        level: String(row.level),
        holder: req.user.name || req.user.email
      }
    });
  } catch (error) {
    next(error);
  }
});
learningRouter.get("/commands", requireAuth, (req, res) => {
  const track = str(req.query.track, 40);
  const query = str(req.query.q, 80).toLowerCase();
  const commands = COMMANDS.filter((c) => {
    if (track && c.track !== track) return false;
    if (!query) return true;
    return [c.command, c.title, c.purpose, c.category].join(" ").toLowerCase().includes(query);
  });
  const troubleshooting = TROUBLESHOOTING.filter((t) => {
    if (track && t.track !== track) return false;
    if (!query) return true;
    return [t.symptom, t.cause, t.fix].join(" ").toLowerCase().includes(query);
  });
  res.json({
    commands,
    troubleshooting,
    tracks: [...new Set(COMMANDS.map((c) => c.track))],
    categories: [...new Set(COMMANDS.map((c) => c.category))]
  });
});
learningRouter.get("/labs", requireAuth, async (req, res, next) => {
  try {
    const sessions = await all(
      `SELECT lab_key, score, completed, updated_at FROM lab_sessions WHERE user_id = ?`,
      [req.user.id]
    );
    const byKey = new Map(sessions.map((s) => [String(s.lab_key), s]));
    res.json({
      labs: LABS.map((lab) => ({
        key: lab.key,
        titleEn: lab.titleEn,
        titleMl: lab.titleMl,
        summaryEn: lab.summaryEn,
        summaryMl: lab.summaryMl,
        icon: lab.icon,
        steps: lab.steps.length,
        checks: lab.checks.length,
        score: byKey.get(lab.key) ? Number(byKey.get(lab.key).score) : 0,
        completed: byKey.get(lab.key) ? Number(byKey.get(lab.key).completed) === 1 : false,
        updatedAt: byKey.get(lab.key) ? String(byKey.get(lab.key).updated_at) : null
      }))
    });
  } catch (error) {
    next(error);
  }
});
learningRouter.get("/labs/:key", requireAuth, async (req, res, next) => {
  try {
    const lab = findLab(String(req.params.key));
    if (!lab) {
      throw new HttpError(404, "lab_not_found", "Lab not found.", "\u0D32\u0D3E\u0D2C\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const session = await one(
      `SELECT state, score, completed FROM lab_sessions WHERE user_id = ? AND lab_key = ?`,
      [req.user.id, lab.key]
    );
    res.json({ lab, session: session ? { state: parseJson(session.state, {}), score: Number(session.score), completed: Number(session.completed) === 1 } : null });
  } catch (error) {
    next(error);
  }
});
learningRouter.post("/labs/:key/progress", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const lab = findLab(String(req.params.key));
    if (!lab) {
      throw new HttpError(404, "lab_not_found", "Lab not found.", "\u0D32\u0D3E\u0D2C\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const score = toInt(req.body?.score, 0, 0, 100);
    const completed = req.body?.completed === true;
    const state = JSON.stringify(req.body?.state ?? {}).slice(0, 2e4);
    const now = nowIso();
    const existing = await one(
      `SELECT id FROM lab_sessions WHERE user_id = ? AND lab_key = ?`,
      [req.user.id, lab.key]
    );
    if (existing) {
      await run(`UPDATE lab_sessions SET state = ?, score = ?, completed = ?, updated_at = ? WHERE id = ?`, [
        state,
        score,
        completed ? 1 : 0,
        now,
        existing.id
      ]);
    } else {
      await run(
        `INSERT INTO lab_sessions (id, user_id, lab_key, state, score, completed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [uid(), req.user.id, lab.key, state, score, completed ? 1 : 0, now, now]
      );
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
learningRouter.get("/dashboard", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const courses = await all(
      `SELECT id, slug, level, title_en, title_ml, summary_en, summary_ml, icon, order_index FROM courses WHERE published = 1 ORDER BY order_index ASC`
    );
    const progress = [];
    for (const course of courses) {
      progress.push({
        courseId: course.id,
        slug: course.slug,
        titleEn: course.title_en,
        titleMl: course.title_ml,
        level: course.level,
        icon: course.icon,
        ...await courseProgress(userId, course.id)
      });
    }
    const lessonsDone = await scalar(
      `SELECT COUNT(*) AS c FROM learning_progress WHERE user_id = ? AND status = 'completed'`,
      [userId]
    );
    const ctfSolved = await scalar(
      `SELECT COUNT(*) AS c FROM ctf_submissions WHERE user_id = ? AND correct = 1`,
      [userId]
    );
    const ctfPoints = await scalar(
      `SELECT COALESCE(SUM(points), 0) AS c FROM ctf_submissions WHERE user_id = ? AND correct = 1`,
      [userId]
    );
    const labCount = await scalar(`SELECT COUNT(*) AS c FROM lab_sessions WHERE user_id = ? AND completed = 1`, [userId]);
    const conversations = await all(
      `SELECT id, title, mode, updated_at FROM conversations WHERE user_id = ? AND archived = 0 ORDER BY updated_at DESC LIMIT 5`,
      [userId]
    );
    const certificates = await scalar(`SELECT COUNT(*) AS c FROM certificates WHERE user_id = ?`, [userId]);
    const reviews = await scalar(`SELECT COUNT(*) AS c FROM code_reviews WHERE user_id = ?`, [userId]);
    const attempts = await all(
      `SELECT score, total, passed, created_at FROM quiz_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`,
      [userId]
    );
    res.json({
      stats: {
        lessonsDone,
        ctfSolved,
        ctfPoints,
        labsCompleted: labCount,
        certificates,
        codeReviews: reviews,
        coursesStarted: progress.filter((p) => p.lessonsDone > 0).length,
        coursesTotal: progress.length,
        quizAverage: attempts.length > 0 ? Math.round(attempts.reduce((sum, a) => sum + Number(a.score), 0) / attempts.length) : null
      },
      courses: progress,
      recentConversations: conversations.map((c) => ({
        id: String(c.id),
        title: String(c.title),
        mode: String(c.mode),
        updatedAt: String(c.updated_at)
      })),
      recentAttempts: attempts.map((a) => ({
        score: Number(a.score),
        total: Number(a.total),
        passed: Number(a.passed) === 1,
        createdAt: String(a.created_at)
      }))
    });
  } catch (error) {
    next(error);
  }
});

// server/routes/practice.ts
import { Router as Router6 } from "express";

// server/analyzer.ts
var SEVERITY_ORDER = ["info", "low", "medium", "high", "critical"];
function severityRank(severity) {
  return SEVERITY_ORDER.indexOf(severity);
}
function highestSeverity(findings) {
  return findings.reduce(
    (worst, f) => severityRank(f.severity) > severityRank(worst) ? f.severity : worst,
    "info"
  );
}
var RULES = [
  {
    id: "py-eval-input",
    languages: ["python"],
    severity: "critical",
    confidence: "high",
    category: "Injection",
    cwe: "CWE-95",
    pattern: /\beval\s*\(|\bexec\s*\(/,
    titleEn: "Dynamic code execution with eval/exec",
    titleMl: "eval/exec \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D41\u0D33\u0D4D\u0D33 \u0D21\u0D48\u0D28\u0D3E\u0D2E\u0D3F\u0D15\u0D4D \u0D15\u0D4B\u0D21\u0D4D \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D37\u0D7B",
    explanationEn: "eval() and exec() run arbitrary Python. If any part of the string comes from a request, file or user input, an attacker can execute their own code on your server.",
    explanationMl: "eval(), exec() \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D0F\u0D24\u0D4D Python \u0D15\u0D4B\u0D21\u0D41\u0D02 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02. \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D3F\u0D7D \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D43 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D09\u0D23\u0D4D\u0D1F\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D28\u0D4D \u0D38\u0D4D\u0D35\u0D28\u0D4D\u0D24\u0D02 \u0D15\u0D4B\u0D21\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02.",
    remediationEn: "Remove eval/exec. Parse data with json.loads, ast.literal_eval for constants, or an explicit mapping of allowed operations.",
    remediationMl: "eval/exec \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15. json.loads, ast.literal_eval \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D05\u0D28\u0D41\u0D35\u0D26\u0D28\u0D40\u0D2F\u0D2E\u0D3E\u0D2F \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D2E\u0D3E\u0D2A\u0D4D\u0D2A\u0D3F\u0D02\u0D17\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: "value = json.loads(payload)  # never eval(payload)",
    fixMl: "value = json.loads(payload)  # eval(payload) \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D"
  },
  {
    id: "py-shell-true",
    languages: ["python"],
    severity: "high",
    confidence: "high",
    category: "Command injection",
    cwe: "CWE-78",
    pattern: /subprocess\.(run|call|Popen|check_output)\s*\([^)]*shell\s*=\s*True|os\.(system|popen)\s*\(/,
    titleEn: "Shell command built from a string",
    titleMl: "\u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D1A\u0D4D\u0D1A \u0D37\u0D46\u0D7D \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D4D",
    explanationEn: "shell=True and os.system pass the string to a shell, so characters like ;, | and $() let input add extra commands.",
    explanationMl: "shell=True, os.system \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D37\u0D46\u0D32\u0D4D\u0D32\u0D3F\u0D28\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41; ;, |, $() \u0D2A\u0D4B\u0D32\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4D\u0D30\u0D24\u0D40\u0D15\u0D19\u0D4D\u0D19\u0D7E \u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D41\u0D15\u0D7E \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.",
    remediationEn: "Pass an argument list with shell=False and validate against an allowlist. Use shutil/subprocess APIs instead of shell pipelines.",
    remediationMl: "shell=False \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D06\u0D7C\u0D17\u0D4D\u0D2F\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D15, \u0D05\u0D28\u0D41\u0D35\u0D26\u0D28\u0D40\u0D2F\u0D2E\u0D3E\u0D2F \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D46\u0D24\u0D3F\u0D30\u0D46 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: 'subprocess.run(["ping", "-c", "1", host], shell=False, check=True)',
    fixMl: 'subprocess.run(["ping", "-c", "1", host], shell=False, check=True)'
  },
  {
    id: "py-pickle",
    languages: ["python"],
    severity: "high",
    confidence: "high",
    category: "Unsafe deserialization",
    cwe: "CWE-502",
    pattern: /pickle\.loads?\s*\(|yaml\.load\s*\((?![^)]*Loader\s*=\s*yaml\.SafeLoader)/,
    titleEn: "Unsafe deserialization",
    titleMl: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D21\u0D40\u0D38\u0D40\u0D30\u0D3F\u0D2F\u0D32\u0D48\u0D38\u0D47\u0D37\u0D7B",
    explanationEn: "pickle and unsafe yaml.load can construct arbitrary objects and run code when loading untrusted data.",
    explanationMl: "pickle, \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 yaml.load \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D2E\u0D4D\u0D2A\u0D4B\u0D7E \u0D15\u0D4B\u0D21\u0D4D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D02 \u0D12\u0D2C\u0D4D\u0D1C\u0D15\u0D4D\u0D1F\u0D41\u0D15\u0D7E \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D02 \u0D15\u0D34\u0D3F\u0D2F\u0D41\u0D02.",
    remediationEn: "Use json for data interchange, or yaml.safe_load(). Never unpickle data from a network or upload.",
    remediationMl: "\u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D json \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D yaml.safe_load() \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. \u0D28\u0D46\u0D31\u0D4D\u0D31\u0D4D\u200C\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D41\u0D33\u0D4D\u0D33 pickle \u0D12\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D32\u0D41\u0D02 \u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D30\u0D41\u0D24\u0D4D.",
    fixEn: "data = yaml.safe_load(text)",
    fixMl: "data = yaml.safe_load(text)"
  },
  {
    id: "py-sql-format",
    languages: ["python"],
    severity: "high",
    confidence: "high",
    category: "SQL injection",
    cwe: "CWE-89",
    pattern: /(execute|executemany)\s*\(\s*(f["']|["'][^"']*["']\s*%|["'][^"']*["']\s*\.format|["'][^"']*["']\s*\+)/,
    titleEn: "SQL query assembled with string formatting",
    titleMl: "\u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D2B\u0D4B\u0D7C\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D1A\u0D4D\u0D1A SQL \u0D15\u0D4D\u0D35\u0D31\u0D3F",
    explanationEn: "Formatting user values into SQL lets input change the query structure (SQL injection).",
    explanationMl: "\u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D43 \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E SQL-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2B\u0D4B\u0D7C\u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D15\u0D4D\u0D35\u0D31\u0D3F\u0D2F\u0D41\u0D1F\u0D46 \u0D18\u0D1F\u0D28 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D7B \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41 (SQL injection).",
    remediationEn: 'Use driver parameters: cursor.execute("SELECT ... WHERE id = %s", (user_id,)).',
    remediationMl: '\u0D21\u0D4D\u0D30\u0D48\u0D35\u0D7C \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D41\u0D15\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15: cursor.execute("SELECT ... WHERE id = %s", (user_id,)).',
    fixEn: 'cursor.execute("SELECT * FROM users WHERE email = %s", (email,))',
    fixMl: 'cursor.execute("SELECT * FROM users WHERE email = %s", (email,))'
  },
  {
    id: "py-verify-false",
    languages: ["python"],
    severity: "critical",
    confidence: "high",
    category: "Transport security",
    cwe: "CWE-295",
    pattern: /verify\s*=\s*False|ssl\._create_unverified_context/,
    titleEn: "TLS certificate verification disabled",
    titleMl: "TLS \u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D05\u0D2A\u0D4D\u0D30\u0D3E\u0D2A\u0D4D\u0D24\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D3F",
    explanationEn: "Disabling verification removes protection against man-in-the-middle attackers.",
    explanationMl: "\u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D05\u0D2A\u0D4D\u0D30\u0D3E\u0D2A\u0D4D\u0D24\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2E\u0D3E\u0D7B-\u0D07\u0D7B-\u0D26\u0D3F-\u0D2E\u0D3F\u0D21\u0D3F\u0D7D \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D02\u0D30\u0D15\u0D4D\u0D37\u0D23\u0D02 \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.",
    remediationEn: "Keep verification on and install the correct CA bundle (certifi) instead.",
    remediationMl: "\u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D3F \u0D35\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F CA \u0D2C\u0D23\u0D4D\u0D1F\u0D3F\u0D7D (certifi) \u0D07\u0D7B\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D7E \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.",
    fixEn: "requests.get(url, timeout=10)  # verification enabled by default",
    fixMl: "requests.get(url, timeout=10)  # \u0D38\u0D4D\u0D35\u0D24\u0D35\u0D47 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D13\u0D23\u0D3E\u0D23\u0D4D"
  },
  {
    id: "py-hardcoded-secret",
    languages: ["python", "javascript", "php", "bash"],
    severity: "high",
    confidence: "medium",
    category: "Secrets",
    cwe: "CWE-798",
    pattern: /(api[_-]?key|secret|password|token)\s*[:=]\s*["'][A-Za-z0-9_\-\.\/+=]{12,}["']/i,
    titleEn: "Possible hardcoded credential",
    titleMl: "\u0D15\u0D4B\u0D21\u0D3F\u0D7D \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3F\u0D1A\u0D4D\u0D1A \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D7D \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D24",
    explanationEn: "Secrets committed to source end up in git history, backups and logs. Rotating them is expensive.",
    explanationMl: "\u0D38\u0D4B\u0D34\u0D4D\u0D38\u0D3F\u0D7D \u0D09\u0D31\u0D2A\u0D4D\u0D2A\u0D3F\u0D1A\u0D4D\u0D1A \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E git \u0D1A\u0D30\u0D3F\u0D24\u0D4D\u0D30\u0D24\u0D4D\u0D24\u0D3F\u0D32\u0D41\u0D02 \u0D32\u0D4B\u0D17\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D41\u0D02 \u0D0E\u0D24\u0D4D\u0D24\u0D41\u0D02; \u0D2A\u0D3F\u0D28\u0D4D\u0D28\u0D40\u0D1F\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D47\u0D23\u0D4D\u0D1F\u0D3F \u0D35\u0D30\u0D41\u0D02.",
    remediationEn: "Read secrets from environment variables or a secret manager, and rotate anything already committed.",
    remediationMl: "\u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E \u0D0E\u0D7B\u0D35\u0D2F\u0D4B\u0D7A\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D35\u0D47\u0D30\u0D3F\u0D2F\u0D2C\u0D3F\u0D33\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15; \u0D07\u0D24\u0D3F\u0D28\u0D15\u0D02 \u0D15\u0D2E\u0D4D\u0D2E\u0D3F\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D35 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D41\u0D15.",
    fixEn: 'api_key = os.environ["API_KEY"]',
    fixMl: 'api_key = os.environ["API_KEY"]'
  },
  {
    id: "py-debug-true",
    languages: ["python"],
    severity: "medium",
    confidence: "medium",
    category: "Misconfiguration",
    cwe: "CWE-489",
    pattern: /debug\s*=\s*True/,
    titleEn: "Debug mode enabled",
    titleMl: "\u0D21\u0D40\u0D2C\u0D17\u0D4D \u0D2E\u0D4B\u0D21\u0D4D \u0D13\u0D23\u0D3E\u0D23\u0D4D",
    explanationEn: "Framework debug pages can expose source, configuration and an interactive console.",
    explanationMl: "\u0D21\u0D40\u0D2C\u0D17\u0D4D \u0D2A\u0D47\u0D1C\u0D41\u0D15\u0D7E \u0D38\u0D4B\u0D34\u0D4D\u0D38\u0D4D, \u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D31\u0D47\u0D37\u0D7B, \u0D07\u0D28\u0D4D\u0D31\u0D31\u0D3E\u0D15\u0D4D\u0D1F\u0D40\u0D35\u0D4D \u0D15\u0D7A\u0D38\u0D4B\u0D7E \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D35\u0D46\u0D33\u0D3F\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D24\u0D4D\u0D24\u0D3E\u0D02.",
    remediationEn: "Drive debug from an environment flag that is off in production.",
    remediationMl: "\u0D2A\u0D4D\u0D30\u0D4A\u0D21\u0D15\u0D4D\u0D37\u0D28\u0D3F\u0D7D \u0D13\u0D2B\u0D4D \u0D06\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D0E\u0D7B\u0D35\u0D2F\u0D4B\u0D7A\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D21\u0D40\u0D2C\u0D17\u0D4D \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: 'app.run(debug=os.environ.get("FLASK_DEBUG") == "1")',
    fixMl: 'app.run(debug=os.environ.get("FLASK_DEBUG") == "1")'
  },
  {
    id: "py-random-token",
    languages: ["python"],
    severity: "medium",
    confidence: "high",
    category: "Cryptography",
    cwe: "CWE-338",
    pattern: /random\.(random|randint|choice|choices)\s*\([^)]*\)[^\n]*(token|password|secret|session|reset)/i,
    titleEn: "Non-cryptographic randomness for a security value",
    titleMl: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D \u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D17\u0D4D\u0D30\u0D3E\u0D2B\u0D3F\u0D15\u0D4D \u0D05\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D31\u0D3E\u0D7B\u0D21\u0D02",
    explanationEn: "random is predictable. Tokens, salts and reset codes must use a CSPRNG.",
    explanationMl: "random \u0D2A\u0D4D\u0D30\u0D35\u0D1A\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D3E\u0D23\u0D4D. \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D23\u0D41\u0D15\u0D7E, \u0D38\u0D3E\u0D7E\u0D1F\u0D4D\u0D1F\u0D41\u0D15\u0D7E, \u0D31\u0D40\u0D38\u0D46\u0D31\u0D4D\u0D31\u0D4D \u0D15\u0D4B\u0D21\u0D41\u0D15\u0D7E CSPRNG \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D23\u0D02.",
    remediationEn: "Use secrets.token_urlsafe(32) or secrets.token_hex(16).",
    remediationMl: "secrets.token_urlsafe(32) \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D secrets.token_hex(16) \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: "token = secrets.token_urlsafe(32)",
    fixMl: "token = secrets.token_urlsafe(32)"
  },
  {
    id: "py-md5",
    languages: ["python", "javascript", "php"],
    severity: "medium",
    confidence: "high",
    category: "Cryptography",
    cwe: "CWE-328",
    pattern: /\b(md5|sha1)\s*\(|hashlib\.(md5|sha1)\s*\(/i,
    titleEn: "Weak hash algorithm",
    titleMl: "\u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D2E\u0D3E\u0D2F \u0D39\u0D3E\u0D37\u0D4D \u0D05\u0D7D\u0D17\u0D4B\u0D30\u0D3F\u0D24\u0D02",
    explanationEn: "MD5 and SHA-1 are broken for security use: collisions and fast offline cracking.",
    explanationMl: "MD5, SHA-1 \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D30\u0D41\u0D24\u0D4D: \u0D15\u0D42\u0D1F\u0D4D\u0D1F\u0D3F\u0D2F\u0D3F\u0D1F\u0D3F\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D7D \u0D38\u0D3E\u0D27\u0D4D\u0D2F\u0D2E\u0D3E\u0D23\u0D4D, \u0D35\u0D47\u0D17\u0D24\u0D4D\u0D24\u0D3F\u0D7D \u0D15\u0D4D\u0D30\u0D3E\u0D15\u0D4D\u0D15\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D02.",
    remediationEn: "For passwords use scrypt/bcrypt/Argon2id; for integrity use SHA-256 or SHA-3.",
    remediationMl: "\u0D2A\u0D3E\u0D38\u0D4D\u200C\u0D35\u0D47\u0D21\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D scrypt/bcrypt/Argon2id; \u0D05\u0D16\u0D23\u0D4D\u0D21\u0D24\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D4D SHA-256 \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D SHA-3.",
    fixEn: "digest = hashlib.sha256(data).hexdigest()",
    fixMl: "digest = hashlib.sha256(data).hexdigest()"
  },
  {
    id: "js-innerhtml",
    languages: ["javascript"],
    severity: "high",
    confidence: "high",
    category: "Cross-site scripting",
    cwe: "CWE-79",
    pattern: /\.innerHTML\s*=|dangerouslySetInnerHTML|document\.write\s*\(|\.outerHTML\s*=/,
    titleEn: "HTML sink with possible untrusted input",
    titleMl: "\u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D0E\u0D24\u0D4D\u0D24\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 HTML \u0D38\u0D3F\u0D19\u0D4D\u0D15\u0D4D",
    explanationEn: "Assigning HTML strings (innerHTML, document.write, dangerouslySetInnerHTML) executes embedded markup and scripts. Untrusted data here becomes stored or reflected XSS.",
    explanationMl: "innerHTML, document.write, dangerouslySetInnerHTML \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D09\u0D33\u0D4D\u0D33\u0D3F\u0D32\u0D46 \u0D2E\u0D3E\u0D7C\u0D15\u0D4D\u0D15\u0D4D\u0D05\u0D2A\u0D4D\u0D2A\u0D4D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02. \u0D35\u0D3F\u0D36\u0D4D\u0D35\u0D38\u0D28\u0D40\u0D2F\u0D2E\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D07\u0D35\u0D3F\u0D1F\u0D46 \u0D0E\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3E\u0D7D XSS \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D41\u0D02.",
    remediationEn: "Use textContent or framework text rendering. If HTML is required, sanitise with DOMPurify and keep a strict CSP.",
    remediationMl: "textContent \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D2B\u0D4D\u0D30\u0D46\u0D2F\u0D3F\u0D02\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D3F\u0D28\u0D4D\u0D31\u0D46 \u0D1F\u0D46\u0D15\u0D4D\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D31\u0D46\u0D7B\u0D21\u0D31\u0D3F\u0D02\u0D17\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15. HTML \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D DOMPurify \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D36\u0D41\u0D26\u0D4D\u0D27\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D15\u0D7C\u0D36\u0D28\u0D2E\u0D3E\u0D2F CSP \u0D28\u0D3F\u0D32\u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15.",
    fixEn: "element.textContent = userInput;",
    fixMl: "element.textContent = userInput;"
  },
  {
    id: "js-eval",
    languages: ["javascript"],
    severity: "critical",
    confidence: "high",
    category: "Injection",
    cwe: "CWE-95",
    pattern: /(?<![\w.])eval\s*\(|new\s+Function\s*\(|setTimeout\s*\(\s*["']/,
    titleEn: "Dynamic JavaScript execution",
    titleMl: "\u0D21\u0D48\u0D28\u0D3E\u0D2E\u0D3F\u0D15\u0D4D JavaScript \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D37\u0D7B",
    explanationEn: "eval, new Function and string setTimeout execute arbitrary code in your page or process.",
    explanationMl: "eval, new Function, \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D setTimeout \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35 \u0D0F\u0D24\u0D4D \u0D15\u0D4B\u0D21\u0D41\u0D02 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02.",
    remediationEn: "Parse JSON with JSON.parse and dispatch behaviour through explicit functions or a lookup table.",
    remediationMl: "JSON.parse \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15; \u0D2A\u0D4D\u0D30\u0D35\u0D7C\u0D24\u0D4D\u0D24\u0D28\u0D19\u0D4D\u0D19\u0D7E \u0D35\u0D4D\u0D2F\u0D15\u0D4D\u0D24\u0D2E\u0D3E\u0D2F \u0D2B\u0D19\u0D4D\u0D15\u0D4D\u0D37\u0D28\u0D41\u0D15\u0D33\u0D3F\u0D32\u0D42\u0D1F\u0D46 \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: "const data = JSON.parse(text);",
    fixMl: "const data = JSON.parse(text);"
  },
  {
    id: "js-exec",
    languages: ["javascript"],
    severity: "high",
    confidence: "high",
    category: "Command injection",
    cwe: "CWE-78",
    pattern: /child_process[^\n]*exec\s*\(|execSync\s*\(|require\(["']child_process["']\)/,
    titleEn: "Shell execution in Node.js",
    titleMl: "Node.js-\u0D7D \u0D37\u0D46\u0D7D \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D37\u0D7B",
    explanationEn: "child_process.exec runs through a shell; interpolated input can add commands.",
    explanationMl: "child_process.exec \u0D37\u0D46\u0D32\u0D4D\u0D32\u0D3F\u0D32\u0D42\u0D1F\u0D46 \u0D13\u0D1F\u0D41\u0D28\u0D4D\u0D28\u0D41; \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D1A\u0D47\u0D7C\u0D24\u0D4D\u0D24\u0D3E\u0D7D \u0D15\u0D42\u0D1F\u0D41\u0D24\u0D7D \u0D15\u0D2E\u0D3E\u0D7B\u0D21\u0D41\u0D15\u0D7E \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D3E\u0D02.",
    remediationEn: "Use execFile/spawn with an argument array, and validate arguments against an allowlist.",
    remediationMl: "\u0D06\u0D7C\u0D17\u0D4D\u0D2F\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D05\u0D31\u0D47\u0D2F\u0D4B\u0D1F\u0D46 execFile/spawn \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D06\u0D7C\u0D17\u0D4D\u0D2F\u0D41\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: 'execFile("ping", ["-c", "1", host])',
    fixMl: 'execFile("ping", ["-c", "1", host])'
  },
  {
    id: "js-jwt-none",
    languages: ["javascript"],
    severity: "critical",
    confidence: "high",
    category: "Authentication",
    cwe: "CWE-347",
    pattern: /jwt\.(verify|decode)\s*\([^)]*ignoreExpiration\s*:\s*true|algorithms\s*:\s*\[\s*["']none["']/i,
    titleEn: "JWT verification weakened",
    titleMl: "JWT \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28 \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D2E\u0D3E\u0D15\u0D4D\u0D15\u0D3F",
    explanationEn: 'Ignoring expiry or allowing "none" lets forged or expired tokens be accepted.',
    explanationMl: '\u0D15\u0D3E\u0D32\u0D39\u0D30\u0D23\u0D02 \u0D05\u0D35\u0D17\u0D23\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D2F\u0D4B "none" \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15\u0D2F\u0D4B \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D3E\u0D7D \u0D35\u0D4D\u0D2F\u0D3E\u0D1C\u0D2E\u0D3E\u0D2F \u0D1F\u0D4B\u0D15\u0D4D\u0D15\u0D23\u0D41\u0D15\u0D7E \u0D38\u0D4D\u0D35\u0D40\u0D15\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D2A\u0D4D\u0D2A\u0D46\u0D1F\u0D41\u0D02.',
    remediationEn: "Verify with a fixed algorithm list, check exp/iss/aud, and keep the secret server-side.",
    remediationMl: "\u0D28\u0D3F\u0D36\u0D4D\u0D1A\u0D3F\u0D24 \u0D05\u0D7D\u0D17\u0D4B\u0D30\u0D3F\u0D24\u0D02 \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, exp/iss/aud \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D02 \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: 'jwt.verify(token, publicKey, { algorithms: ["RS256"], issuer, audience })',
    fixMl: 'jwt.verify(token, publicKey, { algorithms: ["RS256"], issuer, audience })'
  },
  {
    id: "js-random-token",
    languages: ["javascript"],
    severity: "medium",
    confidence: "high",
    category: "Cryptography",
    cwe: "CWE-338",
    pattern: /Math\.random\s*\(\s*\)[^\n]*(token|password|secret|session|reset|otp)/i,
    titleEn: "Math.random used for a security value",
    titleMl: "\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3E \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D24\u0D4D\u0D24\u0D3F\u0D28\u0D4D Math.random",
    explanationEn: "Math.random is not cryptographically secure and can be predicted from observed output.",
    explanationMl: "Math.random \u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4B\u0D17\u0D4D\u0D30\u0D3E\u0D2B\u0D3F\u0D15\u0D4D \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24\u0D2E\u0D32\u0D4D\u0D32; \u0D14\u0D1F\u0D4D\u0D1F\u0D4D\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D \u0D2A\u0D4D\u0D30\u0D35\u0D1A\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02.",
    remediationEn: 'Use crypto.randomBytes(32).toString("base64url") or crypto.randomUUID().',
    remediationMl: 'crypto.randomBytes(32).toString("base64url") \u0D05\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D crypto.randomUUID() \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.',
    fixEn: 'const token = crypto.randomBytes(32).toString("base64url");',
    fixMl: 'const token = crypto.randomBytes(32).toString("base64url");'
  },
  {
    id: "js-cors-star",
    languages: ["javascript"],
    severity: "medium",
    confidence: "high",
    category: "Misconfiguration",
    cwe: "CWE-942",
    pattern: /Access-Control-Allow-Origin["']?\s*[:,]\s*["']\*["']|cors\(\s*\{\s*origin\s*:\s*["']\*["']/,
    titleEn: "Wildcard CORS with credentials",
    titleMl: "\u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D32\u0D41\u0D15\u0D33\u0D4B\u0D1F\u0D46 \u0D35\u0D48\u0D7D\u0D21\u0D4D\u0D15\u0D3E\u0D7C\u0D21\u0D4D CORS",
    explanationEn: "A wildcard origin lets any site call your API from a browser. Combined with cookies it becomes dangerous.",
    explanationMl: "\u0D35\u0D48\u0D7D\u0D21\u0D4D\u0D15\u0D3E\u0D7C\u0D21\u0D4D \u0D12\u0D31\u0D3F\u0D1C\u0D3F\u0D7B \u0D0F\u0D24\u0D4D \u0D38\u0D48\u0D31\u0D4D\u0D31\u0D3F\u0D28\u0D41\u0D02 \u0D2C\u0D4D\u0D30\u0D57\u0D38\u0D31\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D4D API \u0D35\u0D3F\u0D33\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.",
    remediationEn: "Allow only your own origins and keep credentials off wildcard responses.",
    remediationMl: "\u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D12\u0D31\u0D3F\u0D1C\u0D3F\u0D28\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D35\u0D48\u0D7D\u0D21\u0D4D\u0D15\u0D3E\u0D7C\u0D21\u0D3F\u0D7D \u0D15\u0D4D\u0D30\u0D46\u0D21\u0D7B\u0D37\u0D4D\u0D2F\u0D7D \u0D12\u0D34\u0D3F\u0D35\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: 'app.use(cors({ origin: ["https://app.example.com"], credentials: true }));',
    fixMl: 'app.use(cors({ origin: ["https://app.example.com"], credentials: true }));'
  },
  {
    id: "js-http-url",
    languages: ["javascript", "html", "php"],
    severity: "low",
    confidence: "medium",
    category: "Transport security",
    cwe: "CWE-319",
    pattern: /["']http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0)[a-z0-9.-]+\.[a-z]{2,}/i,
    titleEn: "Plain HTTP endpoint",
    titleMl: "\u0D38\u0D3E\u0D27\u0D3E\u0D30\u0D23 HTTP \u0D0E\u0D7B\u0D21\u0D4D\u0D2A\u0D4B\u0D2F\u0D3F\u0D28\u0D4D\u0D31\u0D4D",
    explanationEn: "Plain HTTP can be read and modified in transit.",
    explanationMl: "HTTP \u0D1F\u0D4D\u0D30\u0D3E\u0D7B\u0D38\u0D3F\u0D31\u0D4D\u0D31\u0D3F\u0D7D \u0D35\u0D3E\u0D2F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D28\u0D41\u0D02 \u0D15\u0D34\u0D3F\u0D2F\u0D41\u0D02.",
    remediationEn: "Use https:// and enable HSTS.",
    remediationMl: "https:// \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, HSTS \u0D13\u0D23\u0D3E\u0D15\u0D4D\u0D15\u0D41\u0D15."
  },
  {
    id: "html-inline-handler",
    languages: ["html"],
    severity: "medium",
    confidence: "medium",
    category: "Cross-site scripting",
    cwe: "CWE-79",
    pattern: /<[^>]+\son(click|error|load|mouseover|focus)\s*=/i,
    titleEn: "Inline event handler",
    titleMl: "\u0D07\u0D7B\u0D32\u0D48\u0D7B \u0D07\u0D35\u0D28\u0D4D\u0D31\u0D4D \u0D39\u0D3E\u0D7B\u0D21\u0D4D\u0D32\u0D7C",
    explanationEn: "Inline handlers need unsafe-inline in CSP and make it easy to inject script through data.",
    explanationMl: "\u0D07\u0D7B\u0D32\u0D48\u0D7B \u0D39\u0D3E\u0D7B\u0D21\u0D4D\u0D32\u0D31\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D CSP-\u0D2F\u0D3F\u0D7D unsafe-inline \u0D35\u0D47\u0D23\u0D02, \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D3F\u0D32\u0D42\u0D1F\u0D46 \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D15\u0D41\u0D24\u0D4D\u0D24\u0D3F\u0D35\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D0E\u0D33\u0D41\u0D2A\u0D4D\u0D2A\u0D2E\u0D3E\u0D23\u0D4D.",
    remediationEn: "Attach listeners in JavaScript and keep CSP without unsafe-inline for scripts.",
    remediationMl: "JavaScript-\u0D7D \u0D32\u0D3F\u0D38\u0D23\u0D7C \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D unsafe-inline \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 CSP \u0D28\u0D3F\u0D32\u0D28\u0D3F\u0D7C\u0D24\u0D4D\u0D24\u0D41\u0D15.",
    fixEn: '<button id="save">Save</button> <!-- listener added in JS -->',
    fixMl: '<button id="save">Save</button> <!-- \u0D32\u0D3F\u0D38\u0D23\u0D7C JS-\u0D7D \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15 -->'
  },
  {
    id: "html-blank-target",
    languages: ["html"],
    severity: "low",
    confidence: "high",
    category: "Client-side",
    cwe: "CWE-1022",
    pattern: /target\s*=\s*["']_blank["'](?![^>]*rel\s*=\s*["'][^"']*noopener)/i,
    titleEn: 'target="_blank" without rel="noopener"',
    titleMl: 'rel="noopener" \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 target="_blank"',
    explanationEn: "The opened page can access window.opener and redirect your tab.",
    explanationMl: "\u0D24\u0D41\u0D31\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D2A\u0D47\u0D1C\u0D3F\u0D28\u0D4D window.opener \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D1F\u0D3E\u0D2C\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D28\u0D3E\u0D15\u0D41\u0D02.",
    remediationEn: 'Add rel="noopener noreferrer".',
    remediationMl: 'rel="noopener noreferrer" \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15.',
    fixEn: '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Docs</a>',
    fixMl: '<a href="https://example.com" target="_blank" rel="noopener noreferrer">Docs</a>'
  },
  {
    id: "sql-concat",
    languages: ["sql", "javascript", "php"],
    severity: "high",
    confidence: "medium",
    category: "SQL injection",
    cwe: "CWE-89",
    pattern: /(SELECT|INSERT|UPDATE|DELETE)[^;\n]{0,80}(\+\s*\w|\|\|\s*\w|["']\s*\+|\.\s*format|\$\{)/i,
    titleEn: "Query string concatenation",
    titleMl: "\u0D15\u0D4D\u0D35\u0D31\u0D3F \u0D38\u0D4D\u0D1F\u0D4D\u0D30\u0D3F\u0D02\u0D17\u0D4D \u0D15\u0D7A\u0D15\u0D3E\u0D31\u0D4D\u0D31\u0D28\u0D47\u0D37\u0D7B",
    explanationEn: "Building SQL by concatenation lets input alter the statement. This is the classic SQL injection pattern.",
    explanationMl: "\u0D15\u0D7A\u0D15\u0D3E\u0D31\u0D4D\u0D31\u0D28\u0D47\u0D37\u0D7B \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D SQL \u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D3F\u0D28\u0D46 \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D7B \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.",
    remediationEn: "Use prepared statements with bound parameters and validate identifiers against an allowlist.",
    remediationMl: "\u0D2C\u0D57\u0D23\u0D4D\u0D1F\u0D4D \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D41\u0D15\u0D33\u0D41\u0D33\u0D4D\u0D33 \u0D2A\u0D4D\u0D30\u0D3F\u0D2A\u0D46\u0D2F\u0D7C\u0D21\u0D4D \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: 'db.query("SELECT * FROM items WHERE id = $1", [id])',
    fixMl: 'db.query("SELECT * FROM items WHERE id = $1", [id])'
  },
  {
    id: "sql-grant-all",
    languages: ["sql"],
    severity: "medium",
    confidence: "high",
    category: "Misconfiguration",
    cwe: "CWE-250",
    pattern: /GRANT\s+ALL[^;]*TO\s+(PUBLIC|["']?root|["']?admin)/i,
    titleEn: "Over-privileged database grant",
    titleMl: "\u0D05\u0D27\u0D3F\u0D15 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D2F\u0D41\u0D33\u0D4D\u0D33 \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D2C\u0D47\u0D38\u0D4D \u0D17\u0D4D\u0D30\u0D3E\u0D28\u0D4D\u0D31\u0D4D",
    explanationEn: "Granting ALL (especially to PUBLIC) breaks least privilege and widens any SQL injection.",
    explanationMl: "ALL (\u0D2A\u0D4D\u0D30\u0D24\u0D4D\u0D2F\u0D47\u0D15\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D PUBLIC-\u0D28\u0D4D) \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D32\u0D40\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D2A\u0D4D\u0D30\u0D3F\u0D35\u0D3F\u0D32\u0D47\u0D1C\u0D4D \u0D24\u0D15\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02, SQL injection \u0D28\u0D4D\u0D31\u0D46 \u0D06\u0D18\u0D3E\u0D24\u0D02 \u0D15\u0D42\u0D1F\u0D4D\u0D1F\u0D41\u0D02.",
    remediationEn: "Grant only the needed statements on the needed tables to a dedicated application role.",
    remediationMl: "\u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D1F\u0D47\u0D2C\u0D3F\u0D33\u0D41\u0D15\u0D33\u0D3F\u0D7D \u0D06\u0D35\u0D36\u0D4D\u0D2F\u0D2E\u0D3E\u0D2F \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02 \u0D12\u0D30\u0D41 \u0D06\u0D2A\u0D4D\u0D32\u0D3F\u0D15\u0D4D\u0D15\u0D47\u0D37\u0D7B \u0D31\u0D4B\u0D33\u0D3F\u0D28\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D15.",
    fixEn: "GRANT SELECT, INSERT, UPDATE ON app.items TO app_user;",
    fixMl: "GRANT SELECT, INSERT, UPDATE ON app.items TO app_user;"
  },
  {
    id: "sql-no-where",
    languages: ["sql"],
    severity: "medium",
    confidence: "medium",
    category: "Data integrity",
    cwe: "CWE-1327",
    pattern: /\b(DELETE\s+FROM|UPDATE)\s+\w+\s*(SET[^;]*)?;/i,
    titleEn: "UPDATE/DELETE without WHERE",
    titleMl: "WHERE \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D4D\u0D24 UPDATE/DELETE",
    explanationEn: "Without a WHERE clause the statement affects every row in the table.",
    explanationMl: "WHERE \u0D07\u0D32\u0D4D\u0D32\u0D46\u0D19\u0D4D\u0D15\u0D3F\u0D7D \u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D47\u0D31\u0D4D\u0D31\u0D4D\u0D2E\u0D46\u0D28\u0D4D\u0D31\u0D4D \u0D1F\u0D47\u0D2C\u0D3F\u0D33\u0D3F\u0D32\u0D46 \u0D0E\u0D32\u0D4D\u0D32\u0D3E \u0D35\u0D30\u0D3F\u0D15\u0D33\u0D46\u0D2F\u0D41\u0D02 \u0D2C\u0D3E\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02.",
    remediationEn: "Add a WHERE clause and test it with SELECT first inside a transaction.",
    remediationMl: "WHERE \u0D1A\u0D47\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D15, \u0D1F\u0D4D\u0D30\u0D3E\u0D7B\u0D38\u0D3E\u0D15\u0D4D\u0D37\u0D28\u0D3F\u0D7D SELECT \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D06\u0D26\u0D4D\u0D2F\u0D02 \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: "UPDATE items SET status = $1 WHERE id = $2;",
    fixMl: "UPDATE items SET status = $1 WHERE id = $2;"
  },
  {
    id: "php-superglobal",
    languages: ["php"],
    severity: "high",
    confidence: "medium",
    category: "Injection",
    cwe: "CWE-20",
    pattern: /\$_(GET|POST|REQUEST|COOKIE)\s*\[[^\]]+\]\s*(?![^;]*htmlspecialchars)/,
    titleEn: "Raw request data used directly",
    titleMl: "\u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D3E \u0D21\u0D3E\u0D31\u0D4D\u0D31 \u0D28\u0D47\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D4D \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41",
    explanationEn: "Superglobals are attacker controlled. Use them without validation, escaping or parameter binding and you get XSS, SQLi or file inclusion.",
    explanationMl: "\u0D38\u0D42\u0D2A\u0D4D\u0D2A\u0D7C\u0D17\u0D4D\u0D32\u0D4B\u0D2C\u0D32\u0D41\u0D15\u0D7E \u0D06\u0D15\u0D4D\u0D30\u0D2E\u0D23\u0D15\u0D3E\u0D30\u0D28\u0D4D \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02. \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28\u0D2F\u0D4B \u0D0E\u0D38\u0D4D\u0D15\u0D47\u0D2A\u0D4D\u0D2A\u0D3F\u0D02\u0D17\u0D4B \u0D07\u0D32\u0D4D\u0D32\u0D3E\u0D24\u0D46 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D3E\u0D7D XSS/SQLi \u0D09\u0D23\u0D4D\u0D1F\u0D3E\u0D15\u0D41\u0D02.",
    remediationEn: "Validate input, escape output with htmlspecialchars, and bind SQL parameters.",
    remediationMl: "\u0D07\u0D7B\u0D2A\u0D41\u0D1F\u0D4D\u0D1F\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15, htmlspecialchars \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D0E\u0D38\u0D4D\u0D15\u0D47\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15, SQL \u0D2A\u0D3E\u0D30\u0D3E\u0D2E\u0D40\u0D31\u0D4D\u0D31\u0D31\u0D41\u0D15\u0D7E \u0D2C\u0D48\u0D7B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.",
    fixEn: 'echo htmlspecialchars($_POST["name"] ?? "", ENT_QUOTES, "UTF-8");',
    fixMl: 'echo htmlspecialchars($_POST["name"] ?? "", ENT_QUOTES, "UTF-8");'
  },
  {
    id: "php-include",
    languages: ["php"],
    severity: "high",
    confidence: "medium",
    category: "File inclusion",
    cwe: "CWE-98",
    pattern: /\b(include|require)(_once)?\s*\(?\s*\$_(GET|POST|REQUEST|COOKIE)/i,
    titleEn: "Include path from request data",
    titleMl: "\u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D3E \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D2F\u0D3F\u0D7D \u0D28\u0D3F\u0D28\u0D4D\u0D28\u0D41\u0D33\u0D4D\u0D33 \u0D07\u0D7B\u0D15\u0D4D\u0D32\u0D42\u0D21\u0D4D \u0D2A\u0D3E\u0D24",
    explanationEn: "User-controlled include paths can load remote or local files, leading to code execution.",
    explanationMl: "\u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D4D \u0D28\u0D3F\u0D2F\u0D28\u0D4D\u0D24\u0D4D\u0D30\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28 \u0D07\u0D7B\u0D15\u0D4D\u0D32\u0D42\u0D21\u0D4D \u0D2A\u0D3E\u0D24 \u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D/\u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E \u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D15\u0D4B\u0D21\u0D4D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D02.",
    remediationEn: "Map request values to a fixed allowlist of template files.",
    remediationMl: "\u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D3E \u0D2E\u0D42\u0D32\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E \u0D28\u0D3F\u0D36\u0D4D\u0D1A\u0D3F\u0D24 \u0D1F\u0D46\u0D02\u0D2A\u0D4D\u0D32\u0D47\u0D31\u0D4D\u0D31\u0D4D \u0D32\u0D3F\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2E\u0D3E\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.",
    fixEn: '$pages = ["home" => "home.php", "about" => "about.php"]; include $pages[$page] ?? "home.php";',
    fixMl: '$pages = ["home" => "home.php", "about" => "about.php"]; include $pages[$page] ?? "home.php";'
  },
  {
    id: "bash-curl-pipe",
    languages: ["bash"],
    severity: "medium",
    confidence: "high",
    category: "Supply chain",
    cwe: "CWE-494",
    pattern: /curl[^\n|]*\|\s*(sudo\s+)?(bash|sh)\b|wget[^\n|]*\|\s*(sudo\s+)?(bash|sh)\b/,
    titleEn: "Remote script piped to a shell",
    titleMl: "\u0D31\u0D3F\u0D2E\u0D4B\u0D1F\u0D4D\u0D1F\u0D4D \u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D28\u0D47\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D4D \u0D37\u0D46\u0D32\u0D4D\u0D32\u0D3F\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D",
    explanationEn: "Piping a download into bash runs whatever the server returns, with no review or integrity check.",
    explanationMl: "\u0D21\u0D57\u0D7A\u0D32\u0D4B\u0D21\u0D4D \u0D28\u0D47\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D4D bash-\u0D32\u0D47\u0D15\u0D4D\u0D15\u0D4D \u0D2A\u0D48\u0D2A\u0D4D\u0D2A\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D24\u0D46 \u0D38\u0D46\u0D7C\u0D35\u0D7C \u0D28\u0D7D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D24\u0D4D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D02.",
    remediationEn: "Download the script, verify a published checksum or signature, read it, then run it.",
    remediationMl: "\u0D38\u0D4D\u0D15\u0D4D\u0D30\u0D3F\u0D2A\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D21\u0D57\u0D7A\u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24\u0D4D \u0D1A\u0D46\u0D15\u0D4D\u0D15\u0D4D\u0D38\u0D02/\u0D38\u0D3F\u0D17\u0D4D\u0D28\u0D47\u0D1A\u0D4D\u0D1A\u0D7C \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D35\u0D3E\u0D2F\u0D3F\u0D1A\u0D4D\u0D1A\u0D24\u0D3F\u0D28\u0D4D \u0D36\u0D47\u0D37\u0D02 \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: "curl -fsSLO https://example.com/install.sh && sha256sum -c install.sh.sha256 && bash install.sh",
    fixMl: "curl -fsSLO https://example.com/install.sh && sha256sum -c install.sh.sha256 && bash install.sh"
  },
  {
    id: "bash-chmod-777",
    languages: ["bash", "python"],
    severity: "medium",
    confidence: "high",
    category: "Permissions",
    cwe: "CWE-732",
    pattern: /chmod\s+(-R\s+)?777|os\.chmod\s*\([^)]*0o?777/,
    titleEn: "World-writable permissions",
    titleMl: "\u0D0E\u0D32\u0D4D\u0D32\u0D3E\u0D35\u0D7C\u0D15\u0D4D\u0D15\u0D41\u0D02 \u0D0E\u0D34\u0D41\u0D24\u0D3E\u0D35\u0D41\u0D28\u0D4D\u0D28 \u0D05\u0D28\u0D41\u0D2E\u0D24\u0D3F\u0D15\u0D7E",
    explanationEn: "chmod 777 lets any local user modify or replace the file or directory contents.",
    explanationMl: "chmod 777 \u0D0F\u0D24\u0D4D \u0D32\u0D4B\u0D15\u0D4D\u0D15\u0D7D \u0D09\u0D2A\u0D2F\u0D4B\u0D15\u0D4D\u0D24\u0D3E\u0D35\u0D3F\u0D28\u0D41\u0D02 \u0D2B\u0D2F\u0D7D \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3E\u0D28\u0D41\u0D02 \u0D2E\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D38\u0D4D\u0D25\u0D3E\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D28\u0D41\u0D02 \u0D05\u0D28\u0D41\u0D35\u0D26\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D41.",
    remediationEn: "Use 600 for secrets, 644 for files, 755 for executables and directories, and set an owner.",
    remediationMl: "\u0D30\u0D39\u0D38\u0D4D\u0D2F\u0D19\u0D4D\u0D19\u0D7E\u0D15\u0D4D\u0D15\u0D4D 600, \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D 644, \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D1F\u0D4D\u0D1F\u0D2C\u0D3F\u0D33\u0D41\u0D15\u0D7E\u0D15\u0D4D\u0D15\u0D4D 755 \u0D09\u0D2A\u0D2F\u0D4B\u0D17\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
    fixEn: "chmod 600 ~/.ssh/id_ed25519",
    fixMl: "chmod 600 ~/.ssh/id_ed25519"
  }
];
var LIMITATIONS_EN = "Static pattern analysis only: no data-flow tracking, no dependency or configuration review, and no code execution. Findings are leads for a human reviewer, not proof of exploitability. Uploaded code is never executed on the server.";
var LIMITATIONS_ML = "\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D3E\u0D31\u0D4D\u0D31\u0D3F\u0D15\u0D4D \u0D2A\u0D3E\u0D31\u0D4D\u0D31\u0D47\u0D7A \u0D35\u0D3F\u0D36\u0D15\u0D32\u0D28\u0D02 \u0D2E\u0D3E\u0D24\u0D4D\u0D30\u0D02: \u0D21\u0D3E\u0D31\u0D4D\u0D31\u0D3E \u0D2B\u0D4D\u0D32\u0D4B \u0D1F\u0D4D\u0D30\u0D3E\u0D15\u0D4D\u0D15\u0D3F\u0D02\u0D17\u0D4D, \u0D21\u0D3F\u0D2A\u0D4D\u0D2A\u0D7B\u0D21\u0D7B\u0D38\u0D3F/\u0D15\u0D4B\u0D7A\u0D2B\u0D3F\u0D17\u0D31\u0D47\u0D37\u0D7B \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28, \u0D15\u0D4B\u0D21\u0D4D \u0D0E\u0D15\u0D4D\u0D38\u0D3F\u0D15\u0D4D\u0D2F\u0D42\u0D37\u0D7B \u0D0E\u0D28\u0D4D\u0D28\u0D3F\u0D35\u0D2F\u0D3F\u0D32\u0D4D\u0D32. \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D32\u0D41\u0D15\u0D7E \u0D2E\u0D28\u0D41\u0D37\u0D4D\u0D2F \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D28\u0D2F\u0D4D\u0D15\u0D4D\u0D15\u0D41\u0D33\u0D4D\u0D33 \u0D38\u0D42\u0D1A\u0D28\u0D15\u0D33\u0D3E\u0D23\u0D4D, \u0D26\u0D41\u0D7C\u0D2C\u0D32\u0D24\u0D2F\u0D41\u0D1F\u0D46 \u0D24\u0D46\u0D33\u0D3F\u0D35\u0D32\u0D4D\u0D32. \u0D05\u0D2A\u0D4D\u200C\u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D24 \u0D15\u0D4B\u0D21\u0D4D \u0D38\u0D46\u0D7C\u0D35\u0D31\u0D3F\u0D7D \u0D13\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D28\u0D4D\u0D28\u0D3F\u0D32\u0D4D\u0D32.";
function detectLanguage(code, filename) {
  const name = (filename ?? "").toLowerCase();
  if (name.endsWith(".py")) return "python";
  if (name.endsWith(".js") || name.endsWith(".jsx") || name.endsWith(".ts") || name.endsWith(".tsx") || name.endsWith(".mjs")) return "javascript";
  if (name.endsWith(".html") || name.endsWith(".htm")) return "html";
  if (name.endsWith(".sql")) return "sql";
  if (name.endsWith(".php")) return "php";
  if (name.endsWith(".sh") || name.endsWith(".bash")) return "bash";
  if (/^\s*(def |import |from .+ import |class )/m.test(code) && /:\s*$/m.test(code)) return "python";
  if (/\b(SELECT|INSERT INTO|UPDATE|DELETE FROM)\b/i.test(code)) return "sql";
  if (/<\s*(html|div|body|form|script)\b/i.test(code)) return "html";
  if (/\$_(GET|POST|REQUEST)\b|<\?php/i.test(code)) return "php";
  if (/^\s*#!.*\b(bash|sh)\b/m.test(code)) return "bash";
  if (/\b(const|let|function|=>|require\(|import .+ from)\b/.test(code)) return "javascript";
  return "unknown";
}
function analyzeCode(code, language, filename) {
  const source = typeof code === "string" ? code : "";
  const resolved = language && language !== "unknown" ? language : detectLanguage(source, filename);
  const lines = source.split(/\r?\n/);
  const findings = [];
  if (source.trim().length === 0) {
    return {
      language: resolved,
      findings: [],
      counts: { info: 0, low: 0, medium: 0, high: 0, critical: 0 },
      highestSeverity: "info",
      summaryEn: "No code supplied. Paste or upload a file to review.",
      summaryMl: "\u0D15\u0D4B\u0D21\u0D4D \u0D28\u0D7D\u0D15\u0D3F\u0D2F\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D32\u0D4D\u0D32. \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D30\u0D41 \u0D2B\u0D2F\u0D7D \u0D2A\u0D47\u0D38\u0D4D\u0D31\u0D4D\u0D31\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\u0D2F\u0D4B \u0D05\u0D2A\u0D4D\u200C\u0D32\u0D4B\u0D21\u0D4D \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15\u0D2F\u0D4B \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D41\u0D15.",
      limitationsEn: LIMITATIONS_EN,
      limitationsMl: LIMITATIONS_ML
    };
  }
  for (const rule of RULES) {
    if (!rule.languages.includes(resolved) && resolved !== "unknown") continue;
    if (!rule.languages.includes(resolved) && resolved === "unknown" && !["python", "javascript"].includes(rule.languages[0])) continue;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (line.trim().startsWith("//") && rule.id !== "js-http-url") continue;
      const match = rule.pattern.exec(line);
      if (!match) continue;
      findings.push({
        ruleId: rule.id,
        severity: rule.severity,
        confidence: rule.confidence,
        category: rule.category,
        line: i + 1,
        column: match.index + 1,
        snippet: line.trim().slice(0, 220),
        titleEn: rule.titleEn,
        titleMl: rule.titleMl,
        explanationEn: rule.explanationEn,
        explanationMl: rule.explanationMl,
        remediationEn: rule.remediationEn,
        remediationMl: rule.remediationMl,
        fixEn: rule.fixEn,
        fixMl: rule.fixMl,
        cwe: rule.cwe
      });
    }
  }
  findings.sort((a, b) => b.line - a.line || severityRank(b.severity) - severityRank(a.severity));
  const counts = { info: 0, low: 0, medium: 0, high: 0, critical: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  const worst = highestSeverity(findings);
  const summaryEn = findings.length === 0 ? `No matches for the ${RULES.length} built-in insecure-pattern rules in this ${resolved} snippet. This is not a clean bill of health.` : `${findings.length} finding${findings.length === 1 ? "" : "s"} in ${lines.length} lines of ${resolved}: ${counts.critical} critical, ${counts.high} high, ${counts.medium} medium, ${counts.low} low. Highest severity: ${worst}.`;
  const summaryMl = findings.length === 0 ? `${RULES.length} \u0D05\u0D28\u0D4D\u0D24\u0D7C\u0D28\u0D3F\u0D7C\u0D2E\u0D4D\u0D2E\u0D3F\u0D24 \u0D05\u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D3F\u0D24 \u0D2A\u0D3E\u0D31\u0D4D\u0D31\u0D47\u0D7A \u0D28\u0D3F\u0D2F\u0D2E\u0D19\u0D4D\u0D19\u0D33\u0D3F\u0D7D \u0D08 ${resolved} \u0D15\u0D4B\u0D21\u0D3F\u0D7D \u0D12\u0D28\u0D4D\u0D28\u0D41\u0D02 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32. \u0D07\u0D24\u0D4D \u0D2A\u0D42\u0D7C\u0D23\u0D4D\u0D23 \u0D38\u0D41\u0D30\u0D15\u0D4D\u0D37\u0D2F\u0D41\u0D1F\u0D46 \u0D38\u0D7C\u0D1F\u0D4D\u0D1F\u0D3F\u0D2B\u0D3F\u0D15\u0D4D\u0D15\u0D31\u0D4D\u0D31\u0D32\u0D4D\u0D32.` : `${lines.length} \u0D35\u0D30\u0D3F\u0D15\u0D33\u0D3F\u0D7D ${findings.length} \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D7D: ${counts.critical} \u0D15\u0D4D\u0D30\u0D3F\u0D1F\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D7D, ${counts.high} \u0D09\u0D2F\u0D7C\u0D28\u0D4D\u0D28\u0D24\u0D4D, ${counts.medium} \u0D07\u0D1F\u0D24\u0D4D\u0D24\u0D30\u0D02, ${counts.low} \u0D24\u0D3E\u0D34\u0D4D\u0D28\u0D4D\u0D28\u0D24\u0D4D. \u0D0F\u0D31\u0D4D\u0D31\u0D35\u0D41\u0D02 \u0D17\u0D41\u0D30\u0D41\u0D24\u0D30\u0D02: ${worst}.`;
  return {
    language: resolved,
    findings,
    counts,
    highestSeverity: worst,
    summaryEn,
    summaryMl,
    limitationsEn: LIMITATIONS_EN,
    limitationsMl: LIMITATIONS_ML
  };
}
var RULE_COUNT = RULES.length;

// server/routes/practice.ts
var practiceRouter = Router6();
function challengePublic(row, solved, unlocked) {
  const hints = parseJson(row.hints, []);
  return {
    id: row.id,
    slug: row.slug,
    titleEn: row.title_en,
    titleMl: row.title_ml,
    category: row.category,
    difficulty: row.difficulty,
    points: Number(row.points),
    solved,
    hintCount: hints.length,
    hintsUnlocked: unlocked
  };
}
async function loadChallenge(slug) {
  const row = await one(`SELECT * FROM ctf_challenges WHERE slug = ? AND published = 1`, [slug]);
  if (!row) {
    throw new HttpError(404, "challenge_not_found", "Challenge not found.", "\u0D1A\u0D32\u0D1E\u0D4D\u0D1A\u0D4D \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
  }
  return row;
}
practiceRouter.get("/ctf/challenges", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const rows = await all(`SELECT * FROM ctf_challenges WHERE published = 1 ORDER BY points ASC, slug ASC`);
    const solvedRows = await all(`SELECT DISTINCT challenge_id FROM ctf_submissions WHERE user_id = ? AND correct = 1`, [
      userId
    ]);
    const hintRows = await all(`SELECT challenge_id FROM ctf_hint_unlocks WHERE user_id = ?`, [userId]);
    const solvedSet = new Set(solvedRows.map((r) => r.challenge_id));
    const hintCount = /* @__PURE__ */ new Map();
    for (const r of hintRows) hintCount.set(r.challenge_id, (hintCount.get(r.challenge_id) ?? 0) + 1);
    const challenges = rows.map((r) => challengePublic(r, solvedSet.has(r.id), hintCount.get(r.id) ?? 0));
    res.json({
      challenges,
      stats: {
        total: challenges.length,
        solved: challenges.filter((c) => c.solved).length,
        points: challenges.filter((c) => c.solved).reduce((sum, c) => sum + c.points, 0)
      }
    });
  } catch (error) {
    next(error);
  }
});
practiceRouter.get("/ctf/challenges/:slug", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const row = await loadChallenge(String(req.params.slug));
    const solvedRow = await one(
      `SELECT id FROM ctf_submissions WHERE user_id = ? AND challenge_id = ? AND correct = 1`,
      [userId, row.id]
    );
    const unlockedRows = await all(
      `SELECT hint_index FROM ctf_hint_unlocks WHERE user_id = ? AND challenge_id = ? ORDER BY hint_index ASC`,
      [userId, row.id]
    );
    const hints = parseJson(row.hints, []);
    const unlocked = new Set(unlockedRows.map((r) => Number(r.hint_index)));
    const solved = Boolean(solvedRow);
    const attempts = await scalar(
      `SELECT COUNT(*) FROM ctf_submissions WHERE user_id = ? AND challenge_id = ?`,
      [userId, row.id]
    );
    res.json({
      challenge: {
        id: row.id,
        slug: row.slug,
        titleEn: row.title_en,
        titleMl: row.title_ml,
        category: row.category,
        difficulty: row.difficulty,
        points: Number(row.points),
        promptEn: row.prompt_en,
        promptMl: row.prompt_ml,
        artifact: row.artifact,
        solved,
        attempts: Number(attempts ?? 0),
        hints: hints.map((hint, index) => ({
          index,
          unlocked: unlocked.has(index) || solved,
          en: unlocked.has(index) || solved ? hint.en : null,
          ml: unlocked.has(index) || solved ? hint.ml : null
        })),
        solutionEn: solved ? row.solution_en : null,
        solutionMl: solved ? row.solution_ml : null
      }
    });
  } catch (error) {
    next(error);
  }
});
practiceRouter.post("/ctf/challenges/:slug/hint", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const row = await loadChallenge(String(req.params.slug));
    const hints = parseJson(row.hints, []);
    const index = toInt(req.body?.index, -1);
    if (index < 0 || index >= hints.length) {
      throw badRequest("invalid_hint", "That hint does not exist.", "\u0D06 \u0D38\u0D42\u0D1A\u0D28 \u0D28\u0D3F\u0D32\u0D35\u0D3F\u0D32\u0D3F\u0D32\u0D4D\u0D32.");
    }
    const existing = await one(
      `SELECT id FROM ctf_hint_unlocks WHERE user_id = ? AND challenge_id = ? AND hint_index = ?`,
      [userId, row.id, index]
    );
    if (!existing) {
      await run(
        `INSERT INTO ctf_hint_unlocks (id, user_id, challenge_id, hint_index, created_at) VALUES (?, ?, ?, ?, ?)`,
        [uid(), userId, row.id, index, nowIso()]
      );
    }
    res.json({ hint: { index, en: hints[index].en, ml: hints[index].ml } });
  } catch (error) {
    next(error);
  }
});
practiceRouter.post("/ctf/challenges/:slug/submit", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const userId = req.user.id;
    const row = await loadChallenge(String(req.params.slug));
    const flag = str(req.body?.flag, 200).trim();
    if (!flag) {
      throw badRequest("flag_required", "Enter a flag to submit.", "\u0D38\u0D2E\u0D7C\u0D2A\u0D4D\u0D2A\u0D3F\u0D15\u0D4D\u0D15\u0D3E\u0D7B \u0D12\u0D30\u0D41 \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D \u0D28\u0D7D\u0D15\u0D41\u0D15.");
    }
    const alreadySolved = await one(
      `SELECT id FROM ctf_submissions WHERE user_id = ? AND challenge_id = ? AND correct = 1`,
      [userId, row.id]
    );
    const correct = sha256Hex(flag.toLowerCase()) === row.flag_hash;
    const points = correct && !alreadySolved ? Number(row.points) : 0;
    await run(
      `INSERT INTO ctf_submissions (id, user_id, challenge_id, submitted_flag, correct, points, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [uid(), userId, row.id, flag.slice(0, 200), correct ? 1 : 0, points, nowIso()]
    );
    if (correct) {
      await audit({
        actorId: userId,
        actorEmail: req.user.email,
        action: "ctf.solved",
        targetType: "ctf_challenge",
        targetId: row.id,
        meta: { slug: row.slug, points },
        ip: clientIp(req)
      });
    }
    const hints = parseJson(row.hints, []);
    res.json({
      correct,
      alreadySolved: Boolean(alreadySolved),
      points,
      messageEn: correct ? alreadySolved ? "Correct flag \u2014 you already solved this challenge." : `Correct flag! +${points} points.` : "That flag is not correct. Review the hints and try again.",
      messageMl: correct ? alreadySolved ? "\u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D \u2014 \u0D08 \u0D1A\u0D32\u0D1E\u0D4D\u0D1A\u0D4D \u0D28\u0D3F\u0D19\u0D4D\u0D19\u0D7E \u0D28\u0D47\u0D30\u0D24\u0D4D\u0D24\u0D46 \u0D2A\u0D30\u0D3F\u0D39\u0D30\u0D3F\u0D1A\u0D4D\u0D1A\u0D3F\u0D1F\u0D4D\u0D1F\u0D41\u0D23\u0D4D\u0D1F\u0D4D." : `\u0D36\u0D30\u0D3F\u0D2F\u0D3E\u0D2F \u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D! +${points} \u0D2A\u0D4B\u0D2F\u0D3F\u0D28\u0D4D\u0D31\u0D41\u0D15\u0D7E.` : "\u0D2B\u0D4D\u0D32\u0D3E\u0D17\u0D4D \u0D36\u0D30\u0D3F\u0D2F\u0D32\u0D4D\u0D32. \u0D38\u0D42\u0D1A\u0D28\u0D15\u0D7E \u0D2A\u0D30\u0D3F\u0D36\u0D4B\u0D27\u0D3F\u0D1A\u0D4D\u0D1A\u0D4D \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.",
      solutionEn: correct ? row.solution_en : null,
      solutionMl: correct ? row.solution_ml : null,
      hintTotal: hints.length
    });
  } catch (error) {
    next(error);
  }
});
practiceRouter.get("/ctf/leaderboard", requireAuth, async (req, res, next) => {
  try {
    const rows = await all(
      `SELECT u.id, u.name, SUM(s.points) AS points, COUNT(DISTINCT s.challenge_id) AS solved
       FROM ctf_submissions s JOIN users u ON u.id = s.user_id
       WHERE s.correct = 1
       GROUP BY u.id, u.name
       ORDER BY points DESC, solved DESC
       LIMIT 20`
    );
    res.json({
      leaderboard: rows.map((r, index) => ({
        rank: index + 1,
        name: str(r.name, 80) || "Learner",
        points: Number(r.points ?? 0),
        solved: Number(r.solved ?? 0),
        isYou: r.id === req.user.id
      }))
    });
  } catch (error) {
    next(error);
  }
});
var MAX_CODE = 6e4;
practiceRouter.post("/tools/analyze", requireAuth, requireCsrf, userRateLimit({ name: "analyze", limit: 20, windowMs: 6e4 }), async (req, res, next) => {
  try {
    const code = typeof req.body?.code === "string" ? req.body.code : "";
    if (!code.trim()) {
      throw badRequest("code_required", "Paste some code to analyse.", "\u0D35\u0D3F\u0D36\u0D15\u0D32\u0D28\u0D02 \u0D1A\u0D46\u0D2F\u0D4D\u0D2F\u0D3E\u0D7B \u0D15\u0D4B\u0D21\u0D4D \u0D12\u0D1F\u0D4D\u0D1F\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15.");
    }
    if (code.length > MAX_CODE) {
      throw badRequest(
        "code_too_large",
        `Code is too large (max ${MAX_CODE.toLocaleString()} characters).`,
        `\u0D15\u0D4B\u0D21\u0D4D \u0D35\u0D33\u0D30\u0D46 \u0D35\u0D32\u0D41\u0D24\u0D3E\u0D23\u0D4D (\u0D2A\u0D30\u0D2E\u0D3E\u0D35\u0D27\u0D3F ${MAX_CODE.toLocaleString()} \u0D05\u0D15\u0D4D\u0D37\u0D30\u0D19\u0D4D\u0D19\u0D7E).`
      );
    }
    const requested = oneOf(req.body?.language, ["auto", "python", "javascript", "html", "sql", "php", "bash"], "auto");
    const language = requested === "auto" ? detectLanguage(code) : requested;
    const filename = str(req.body?.filename, 120);
    const result = analyzeCode(code, language, filename);
    const id = uid();
    await run(
      `INSERT INTO code_reviews (id, user_id, filename, language, code_excerpt, findings, highest_severity, finding_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user.id,
        filename,
        result.language,
        code.slice(0, 800),
        safeJsonStringify(result.findings),
        result.highestSeverity,
        result.findings.length,
        nowIso()
      ]
    );
    res.json({ id, ...result });
  } catch (error) {
    next(error);
  }
});
practiceRouter.get("/tools/reviews", requireAuth, async (req, res, next) => {
  try {
    const rows = await all(
      `SELECT id, filename, language, highest_severity, finding_count, created_at FROM code_reviews
       WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`,
      [req.user.id]
    );
    res.json({
      reviews: rows.map((r) => ({
        id: String(r.id),
        filename: String(r.filename ?? ""),
        language: String(r.language),
        highestSeverity: String(r.highest_severity),
        findingCount: Number(r.finding_count ?? 0),
        createdAt: String(r.created_at)
      }))
    });
  } catch (error) {
    next(error);
  }
});
practiceRouter.get("/tools/reviews/:id", requireAuth, async (req, res, next) => {
  try {
    const row = await one(`SELECT * FROM code_reviews WHERE id = ? AND user_id = ?`, [String(req.params.id), req.user.id]);
    if (!row) {
      throw new HttpError(404, "review_not_found", "Review not found.", "\u0D31\u0D3F\u0D35\u0D4D\u0D2F\u0D42 \u0D15\u0D23\u0D4D\u0D1F\u0D46\u0D24\u0D4D\u0D24\u0D3F\u0D2F\u0D3F\u0D32\u0D4D\u0D32.");
    }
    res.json({
      review: {
        id: String(row.id),
        filename: String(row.filename ?? ""),
        language: String(row.language),
        highestSeverity: String(row.highest_severity),
        findingCount: Number(row.finding_count ?? 0),
        createdAt: String(row.created_at),
        findings: parseJson(row.findings, []),
        codeExcerpt: String(row.code_excerpt ?? "")
      }
    });
  } catch (error) {
    next(error);
  }
});

// server/index.ts
var app = express();
app.set("trust proxy", true);
app.disable("x-powered-by");
app.use(securityHeaders);
app.use(express.json({ limit: `${Math.ceil(MAX_UPLOAD_BYTES / 1e6) + 2}mb` }));
app.use(cookieParser());
app.use(originGuard);
app.use("/api", attachUser);
app.get("/api/health", async (_req, res) => {
  let databaseOk = false;
  try {
    await scalar(`SELECT 1`);
    databaseOk = true;
  } catch {
    databaseOk = false;
  }
  res.status(databaseOk ? 200 : 503).json({
    status: databaseOk ? "ok" : "degraded",
    app: "MJ CYBER AI",
    version: "1.0.0",
    uptimeSeconds: Math.round(process.uptime()),
    database: { ok: databaseOk, kind: dbDescription() },
    ai: { configured: aiKeyPresent(), mode: aiKeyPresent() ? "live" : "demo" },
    email: { configured: emailConfigured() },
    time: (/* @__PURE__ */ new Date()).toISOString()
  });
});
app.use("/api", authRouter);
app.use("/api", chatRouter);
app.use("/api", learningRouter);
app.use("/api", practiceRouter);
app.use("/api", accountRouter);
app.use("/api", adminRouter);
app.use("/api", (_req, res) => {
  res.status(404).json({
    error: {
      code: "not_found",
      messageEn: "That API endpoint does not exist.",
      messageMl: "\u0D06 API \u0D0E\u0D7B\u0D21\u0D4D\u0D2A\u0D4B\u0D2F\u0D3F\u0D28\u0D4D\u0D31\u0D4D \u0D28\u0D3F\u0D32\u0D35\u0D3F\u0D32\u0D3F\u0D32\u0D4D\u0D32."
    }
  });
});
var clientIndex = path3.join(CLIENT_DIR, "index.html");
if (fs3.existsSync(clientIndex)) {
  app.use(
    express.static(CLIENT_DIR, {
      index: false,
      maxAge: IS_PROD ? "1y" : 0,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith("index.html")) {
          res.setHeader("Cache-Control", "no-cache");
        }
      }
    })
  );
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    res.sendFile(clientIndex);
  });
} else {
  app.get("/", (_req, res) => {
    res.status(200).type("text/plain").send('MJ CYBER AI API is running. Build the client with "npm run build" to serve the interface.');
  });
}
app.use((error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        messageEn: error.messageEn,
        messageMl: error.messageMl,
        details: error.details ?? null
      }
    });
    return;
  }
  const err = error;
  if (err?.type === "entity.too.large") {
    res.status(413).json({
      error: {
        code: "payload_too_large",
        messageEn: "The upload is too large. Keep files under 2 MB.",
        messageMl: "\u0D05\u0D2A\u0D4D\u200C\u0D32\u0D4B\u0D21\u0D4D \u0D35\u0D33\u0D30\u0D46 \u0D35\u0D32\u0D41\u0D24\u0D3E\u0D23\u0D4D. \u0D2B\u0D2F\u0D32\u0D41\u0D15\u0D7E 2 MB-\u0D2F\u0D3F\u0D7D \u0D24\u0D3E\u0D34\u0D46\u0D2F\u0D3E\u0D2F\u0D3F \u0D38\u0D42\u0D15\u0D4D\u0D37\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
      }
    });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({
      error: {
        code: "invalid_json",
        messageEn: "The request body is not valid JSON.",
        messageMl: "\u0D05\u0D2D\u0D4D\u0D2F\u0D7C\u0D24\u0D4D\u0D25\u0D28\u0D2F\u0D41\u0D1F\u0D46 \u0D09\u0D33\u0D4D\u0D33\u0D1F\u0D15\u0D4D\u0D15\u0D02 \u0D38\u0D3E\u0D27\u0D41\u0D35\u0D3E\u0D2F JSON \u0D05\u0D32\u0D4D\u0D32."
      }
    });
    return;
  }
  console.error("[mj-cyber-ai] unhandled error:", err?.message ?? error);
  res.status(500).json({
    error: {
      code: "server_error",
      messageEn: "Something went wrong on our side. Please try again.",
      messageMl: "\u0D1E\u0D19\u0D4D\u0D19\u0D33\u0D41\u0D1F\u0D46 \u0D2D\u0D3E\u0D17\u0D24\u0D4D\u0D24\u0D4D \u0D12\u0D30\u0D41 \u0D2A\u0D4D\u0D30\u0D36\u0D4D\u0D28\u0D02 \u0D38\u0D02\u0D2D\u0D35\u0D3F\u0D1A\u0D4D\u0D1A\u0D41. \u0D35\u0D40\u0D23\u0D4D\u0D1F\u0D41\u0D02 \u0D36\u0D4D\u0D30\u0D2E\u0D3F\u0D15\u0D4D\u0D15\u0D41\u0D15."
    }
  });
});
async function start() {
  await initDb();
  const applied = await migrate();
  if (applied.length > 0) console.log(`[mj-cyber-ai] applied migrations: ${applied.join(", ")}`);
  const seed = await seedDatabase();
  const backfilled = await backfillUserRows();
  console.log(
    `[mj-cyber-ai] database=${dbDescription()} courses=${seed.courses} lessons=${seed.lessons} quizzes=${seed.quizzes} challenges=${seed.challenges} profiles=${backfilled}`
  );
  console.log(
    `[mj-cyber-ai] ai=${aiKeyPresent() ? "live" : "demo"} email=${emailConfigured() ? "configured" : "setup-required"} postgres=${Boolean(DATABASE_URL)}`
  );
  const server = app.listen(PORT, HOST, () => {
    console.log(`[mj-cyber-ai] listening on http://${HOST}:${PORT}${APP_URL ? ` (public: ${APP_URL})` : ""}`);
  });
  const shutdown = (signal) => {
    console.log(`[mj-cyber-ai] ${signal} received, shutting down`);
    server.close(() => {
      void closeDb().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 5e3).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}
start().catch((error) => {
  console.error("[mj-cyber-ai] failed to start:", error);
  process.exit(1);
});
export {
  app
};
