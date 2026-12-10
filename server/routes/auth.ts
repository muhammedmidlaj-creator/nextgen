import { Router } from 'express';
import {
  clearSessionCookies,
  consumeEmailToken,
  createSession,
  hashPassword,
  issueEmailToken,
  publicUser,
  requireAuth,
  requireCsrf,
  tokenHash,
  verifyPassword,
} from '../auth';
import { APP_URL, CSRF_COOKIE, IS_PROD, OWNER_EMAIL, SESSION_COOKIE, SESSION_TTL_DAYS } from '../config';
import { one, run, scalar } from '../db';
import { escapeHtml, resetEmail, sendEmail, verificationEmail } from '../email';
import { audit, clientIp, rateLimit } from '../security';
import { backfillUserRows } from '../seed';
import { HttpError, assertEmail, assertPassword, badRequest, nowIso, oneOf, str, uid } from '../util';

export const authRouter = Router();

const THEMES = ['dark', 'light'] as const;
const LANGUAGES = ['ml', 'en', 'both'] as const;

function appUrl(req: import('express').Request): string {
  if (APP_URL) return APP_URL;
  const proto = req.protocol || 'http';
  return `${proto}://${req.get('host') ?? 'localhost'}`;
}

async function loadSettings(userId: string) {
  const row = await one<Record<string, any>>(
    `SELECT theme, language, notifications, ai_style, memory_enabled, save_history FROM user_settings WHERE user_id = ?`,
    [userId],
  );
  return {
    theme: oneOf(row?.theme, THEMES, 'dark'),
    language: oneOf(row?.language, LANGUAGES, 'both'),
    notifications: row ? Number(row.notifications) === 1 : true,
    aiStyle: str(row?.ai_style, 20) || 'balanced',
    memoryEnabled: row ? Number(row.memory_enabled) === 1 : true,
    saveHistory: row ? Number(row.save_history) === 1 : true,
  };
}

async function loadProfile(userId: string) {
  const row = await one<Record<string, any>>(
    `SELECT bio, skill_level, goal, country FROM profiles WHERE user_id = ?`,
    [userId],
  );
  return {
    bio: str(row?.bio, 500),
    skillLevel: str(row?.skill_level, 40) || 'beginner',
    goal: str(row?.goal, 200),
    country: str(row?.country, 80),
  };
}

authRouter.post(
  '/auth/register',
  rateLimit({ name: 'register', limit: 8, windowMs: 10 * 60_000 }),
  async (req, res, next) => {
    try {
      const email = assertEmail(req.body?.email);
      const password = assertPassword(req.body?.password);
      const name = str(req.body?.name, 80).trim() || email.split('@')[0];

      const existing = await one<{ id: string }>(`SELECT id FROM users WHERE email = ?`, [email]);
      if (existing) {
        throw new HttpError(
          409,
          'email_taken',
          'An account already exists for this email. Try signing in instead.',
          'ഈ ഇമെയിലിൽ ഒരു അക്കൗണ്ട് ഇതിനകം ഉണ്ട്. സൈൻ ഇൻ ചെയ്യാൻ ശ്രമിക്കുക.',
        );
      }

      const total = await scalar(`SELECT COUNT(*) AS c FROM users`);
      const role = total === 0 || (OWNER_EMAIL && email === OWNER_EMAIL) ? 'owner' : 'user';
      const id = uid();
      const now = nowIso();
      await run(
        `INSERT INTO users (id, email, password_hash, name, role, status, email_verified, created_at, updated_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, 'active', 0, ?, ?, NULL)`,
        [id, email, hashPassword(password), name, role, now, now],
      );
      await backfillUserRows(id);

      const token = await issueEmailToken(id, 'verify');
      const link = `${appUrl(req)}/verify-email?token=${encodeURIComponent(token)}`;
      const mail = await sendEmail(email, 'Verify your MJ CYBER AI account', verificationEmail(name, link).html);

      const user = await one<Record<string, any>>(`SELECT * FROM users WHERE id = ?`, [id]);
      if (!user) throw new HttpError(500, 'create_failed', 'Account creation failed.', 'അക്കൗണ്ട് സൃഷ്ടിക്കാനായില്ല.');

      if (!mail.sent) {
        // Without an email provider we cannot verify by link; the account stays usable
        // and the UI tells the user verification is pending until mail is configured.
        await run(`UPDATE users SET email_verified = 0 WHERE id = ?`, [id]);
      }

      const csrfToken = await createSession(id, req, res);
      await audit({
        actorId: id,
        actorEmail: email,
        action: 'auth.register',
        targetType: 'user',
        targetId: id,
        meta: { role, verificationEmail: mail.sent ? 'sent' : mail.reason },
        ip: clientIp(req),
      });

      res.status(201).json({
        user: publicUser({
          id,
          email,
          name,
          role: role as 'user' | 'owner',
          status: 'active',
          emailVerified: false,
          createdAt: now,
        }),
        csrfToken,
        verification: mail.sent ? 'sent' : 'unavailable',
        noteEn: mail.sent
          ? 'Check your inbox for the verification link.'
          : 'Email delivery is not configured on this deployment, so the verification link could not be sent. Your account works now; an owner can enable email in Settings.',
        noteMl: mail.sent
          ? 'സ്ഥിരീകരണ ലിങ്കിനായി നിങ്ങളുടെ ഇൻബോക്സ് പരിശോധിക്കുക.'
          : 'ഈ ഡിപ്ലോയ്‌മെന്റിൽ ഇമെയിൽ അയക്കൽ ക്രമീകരിച്ചിട്ടില്ല, അതിനാൽ സ്ഥിരീകരണ ലിങ്ക് അയക്കാനായില്ല. അക്കൗണ്ട് ഇപ്പോൾ പ്രവർത്തിക്കും.',
      });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post(
  '/auth/login',
  rateLimit({ name: 'login', limit: 12, windowMs: 5 * 60_000 }),
  async (req, res, next) => {
    try {
      const email = assertEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const row = await one<Record<string, any>>(
        `SELECT id, email, password_hash, name, role, status, email_verified, created_at FROM users WHERE email = ?`,
        [email],
      );
      const generic = new HttpError(
        401,
        'invalid_credentials',
        'Email or password is incorrect.',
        'ഇമെയിലോ പാസ്‌വേഡോ തെറ്റാണ്.',
      );
      if (!row) {
        throw generic;
      }
      if (!verifyPassword(password, String(row.password_hash))) {
        await audit({
          actorId: String(row.id),
          actorEmail: email,
          action: 'auth.login_failed',
          targetType: 'user',
          targetId: String(row.id),
          ip: clientIp(req),
        });
        throw generic;
      }
      if (String(row.status) === 'suspended') {
        throw new HttpError(
          403,
          'account_suspended',
          'This account is suspended. Contact an administrator.',
          'ഈ അക്കൗണ്ട് സസ്പെൻഡ് ചെയ്തിരിക്കുന്നു. അഡ്മിനിസ്ട്രേറ്ററെ ബന്ധപ്പെടുക.',
        );
      }

      const csrfToken = await createSession(String(row.id), req, res);
      await run(`UPDATE users SET last_login_at = ? WHERE id = ?`, [nowIso(), row.id]);
      await audit({
        actorId: String(row.id),
        actorEmail: email,
        action: 'auth.login',
        targetType: 'user',
        targetId: String(row.id),
        ip: clientIp(req),
      });

      res.json({
        user: publicUser({
          id: String(row.id),
          email: String(row.email),
          name: String(row.name),
          role: row.role,
          status: String(row.status),
          emailVerified: Number(row.email_verified) === 1,
          createdAt: String(row.created_at),
        }),
        csrfToken,
        settings: await loadSettings(String(row.id)),
      });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post('/auth/logout', async (req, res, next) => {
  try {
    const raw = (req as unknown as { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE];
    if (raw) {
      await run(`UPDATE sessions SET revoked_at = ? WHERE id = ?`, [nowIso(), tokenHash(raw)]);
    }
    clearSessionCookies(req, res);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

authRouter.get('/auth/me', requireAuth, async (req, res, next) => {
  try {
    res.json({
      user: publicUser(req.user!),
      settings: await loadSettings(req.user!.id),
      profile: await loadProfile(req.user!.id),
      csrfCookie: CSRF_COOKIE,
      sessionDays: SESSION_TTL_DAYS,
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/auth/change-password', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const next_ = assertPassword(req.body?.newPassword);
    const row = await one<{ password_hash: string }>(`SELECT password_hash FROM users WHERE id = ?`, [req.user!.id]);
    if (!row || !verifyPassword(current, row.password_hash)) {
      throw badRequest('wrong_password', 'Your current password is incorrect.', 'നിലവിലെ പാസ്‌വേഡ് തെറ്റാണ്.');
    }
    await run(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [hashPassword(next_), nowIso(), req.user!.id]);
    await run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ?`, [nowIso(), req.user!.id]);
    const csrfToken = await createSession(req.user!.id, req, res);
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'auth.password_changed',
      targetType: 'user',
      targetId: req.user!.id,
      ip: clientIp(req),
    });
    res.json({ ok: true, csrfToken });
  } catch (error) {
    next(error);
  }
});

authRouter.post(
  '/auth/forgot-password',
  rateLimit({ name: 'forgot', limit: 6, windowMs: 15 * 60_000 }),
  async (req, res, next) => {
    try {
      const email = str(req.body?.email, 200).trim().toLowerCase();
      const row = email
        ? await one<{ id: string; name: string }>(`SELECT id, name FROM users WHERE email = ?`, [email])
        : null;
      let delivered = false;
      if (row) {
        const token = await issueEmailToken(row.id, 'reset');
        const link = `${appUrl(req)}/reset-password?token=${encodeURIComponent(token)}`;
        const mail = await sendEmail(email, 'Reset your MJ CYBER AI password', resetEmail(row.name || 'there', link).html);
        delivered = mail.sent;
        await audit({
          actorId: row.id,
          actorEmail: email,
          action: 'auth.password_reset_requested',
          targetType: 'user',
          targetId: row.id,
          meta: { delivered },
          ip: clientIp(req),
        });
      }
      res.json({
        ok: true,
        delivered,
        noteEn: delivered
          ? 'If that email has an account, a reset link is on its way.'
          : 'If that email has an account, a reset link would be sent. Email delivery is not configured on this deployment, so ask an administrator to reset the password from the admin dashboard.',
        noteMl: delivered
          ? 'ആ ഇമെയിലിന് അക്കൗണ്ട് ഉണ്ടെങ്കിൽ റീസെറ്റ് ലിങ്ക് അയച്ചിട്ടുണ്ട്.'
          : 'ആ ഇമെയിലിന് അക്കൗണ്ട് ഉണ്ടെങ്കിൽ റീസെറ്റ് ലിങ്ക് അയക്കപ്പെടും. ഈ ഡിപ്ലോയ്‌മെന്റിൽ ഇമെയിൽ ക്രമീകരിച്ചിട്ടില്ല, അതിനാൽ അഡ്മിനിസ്ട്രേറ്ററിനോട് പാസ്‌വേഡ് റീസെറ്റ് ആവശ്യപ്പെടുക.',
      });
    } catch (error) {
      next(error);
    }
  },
);

authRouter.post('/auth/reset-password', rateLimit({ name: 'reset', limit: 10, windowMs: 15 * 60_000 }), async (req, res, next) => {
  try {
    const token = str(req.body?.token, 200);
    const password = assertPassword(req.body?.password);
    const consumed = await consumeEmailToken(token, 'reset');
    if (!consumed) {
      throw badRequest(
        'invalid_token',
        'This reset link is invalid or has expired. Request a new one.',
        'ഈ റീസെറ്റ് ലിങ്ക് അസാധുവാണ് അല്ലെങ്കിൽ കാലഹരണപ്പെട്ടു. പുതിയത് അഭ്യർത്ഥിക്കുക.',
      );
    }
    await run(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [
      hashPassword(password),
      nowIso(),
      consumed.userId,
    ]);
    await run(`UPDATE sessions SET revoked_at = ? WHERE user_id = ?`, [nowIso(), consumed.userId]);
    await audit({
      actorId: consumed.userId,
      actorEmail: '',
      action: 'auth.password_reset',
      targetType: 'user',
      targetId: consumed.userId,
      ip: clientIp(req),
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/auth/verify-email', async (req, res, next) => {
  try {
    const token = str(req.body?.token, 200);
    const consumed = await consumeEmailToken(token, 'verify');
    if (!consumed) {
      throw badRequest(
        'invalid_token',
        'This verification link is invalid or has expired.',
        'ഈ സ്ഥിരീകരണ ലിങ്ക് അസാധുവാണ് അല്ലെങ്കിൽ കാലഹരണപ്പെട്ടു.',
      );
    }
    await run(`UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?`, [nowIso(), consumed.userId]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/auth/resend-verification', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    if (req.user!.emailVerified) {
      res.json({ ok: true, alreadyVerified: true });
      return;
    }
    const token = await issueEmailToken(req.user!.id, 'verify');
    const link = `${appUrl(req)}/verify-email?token=${encodeURIComponent(token)}`;
    const mail = await sendEmail(
      req.user!.email,
      'Verify your MJ CYBER AI account',
      verificationEmail(req.user!.name, link).html,
    );
    res.json({
      ok: true,
      delivered: mail.sent,
      noteEn: mail.sent ? 'Verification email sent.' : 'Email delivery is not configured on this deployment.',
      noteMl: mail.sent ? 'സ്ഥിരീകരണ ഇമെയിൽ അയച്ചു.' : 'ഈ ഡിപ്ലോയ്‌മെന്റിൽ ഇമെയിൽ അയക്കൽ ക്രമീകരിച്ചിട്ടില്ല.',
    });
  } catch (error) {
    next(error);
  }
});

export { loadProfile, loadSettings };
export const authHelpers = { escapeHtml, IS_PROD };
