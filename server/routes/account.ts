import { Router } from 'express';
import { hashPassword, requireAuth, requireCsrf, revokeUserSessions } from '../auth';
import { CSRF_COOKIE } from '../config';
import { all, one, run } from '../db';
import { audit, clientIp } from '../security';
import { HttpError, badRequest, nowIso, oneOf, safeJsonStringify, str, toBoolInt, uid, verifyPasswordless } from '../util';

export const accountRouter = Router();

const THEMES = ['dark', 'light'] as const;
const LANGUAGES = ['ml', 'en', 'both'] as const;
const STYLES = ['balanced', 'concise', 'detailed', 'beginner'] as const;

async function ensureSettings(userId: string) {
  const row = await one<Record<string, any>>(`SELECT * FROM user_settings WHERE user_id = ?`, [userId]);
  if (row) return row;
  await run(
    `INSERT INTO user_settings (user_id, theme, language, notifications, ai_style, memory_enabled, save_history, updated_at)
     VALUES (?, 'dark', 'both', 1, 'balanced', 1, 1, ?)`,
    [userId, nowIso()],
  );
  return (await one<Record<string, any>>(`SELECT * FROM user_settings WHERE user_id = ?`, [userId]))!;
}

accountRouter.get('/account/settings', requireAuth, async (req, res, next) => {
  try {
    const row = await ensureSettings(req.user!.id);
    res.json({
      settings: {
        theme: oneOf(row.theme, THEMES, 'dark'),
        language: oneOf(row.language, LANGUAGES, 'both'),
        notifications: Number(row.notifications) === 1,
        aiStyle: oneOf(row.ai_style, STYLES, 'balanced'),
        memoryEnabled: Number(row.memory_enabled) === 1,
        saveHistory: Number(row.save_history) === 1,
      },
    });
  } catch (error) {
    next(error);
  }
});

accountRouter.put('/account/settings', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const row = await ensureSettings(req.user!.id);
    const body = req.body ?? {};
    const theme = body.theme === undefined ? oneOf(row.theme, THEMES, 'dark') : oneOf(body.theme, THEMES, 'dark');
    const language =
      body.language === undefined ? oneOf(row.language, LANGUAGES, 'both') : oneOf(body.language, LANGUAGES, 'both');
    const aiStyle = body.aiStyle === undefined ? oneOf(row.ai_style, STYLES, 'balanced') : oneOf(body.aiStyle, STYLES, 'balanced');
    const notifications = body.notifications === undefined ? Number(row.notifications) : toBoolInt(body.notifications);
    const memoryEnabled = body.memoryEnabled === undefined ? Number(row.memory_enabled) : toBoolInt(body.memoryEnabled);
    const saveHistory = body.saveHistory === undefined ? Number(row.save_history) : toBoolInt(body.saveHistory);
    await run(
      `UPDATE user_settings SET theme = ?, language = ?, notifications = ?, ai_style = ?, memory_enabled = ?, save_history = ?, updated_at = ?
       WHERE user_id = ?`,
      [theme, language, notifications, aiStyle, memoryEnabled, saveHistory, nowIso(), req.user!.id],
    );
    res.json({
      settings: {
        theme,
        language,
        notifications: notifications === 1,
        aiStyle,
        memoryEnabled: memoryEnabled === 1,
        saveHistory: saveHistory === 1,
      },
    });
  } catch (error) {
    next(error);
  }
});

accountRouter.put('/account/profile', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const name = str(req.body?.name, 80).trim();
    if (name.length < 2) {
      throw badRequest('name_required', 'Enter a display name (2+ characters).', 'പ്രദർശന നാമം നൽകുക (2+ അക്ഷരങ്ങൾ).');
    }
    const bio = str(req.body?.bio, 500);
    const skillLevel = oneOf(req.body?.skillLevel, ['absolute-beginner', 'beginner', 'intermediate', 'advanced', 'professional'] as const, 'beginner');
    const goal = str(req.body?.goal, 200);
    const country = str(req.body?.country, 80);
    await run(`UPDATE users SET name = ?, updated_at = ? WHERE id = ?`, [name, nowIso(), req.user!.id]);
    const existing = await one<{ user_id: string }>(`SELECT user_id FROM profiles WHERE user_id = ?`, [req.user!.id]);
    if (existing) {
      await run(`UPDATE profiles SET bio = ?, skill_level = ?, goal = ?, country = ?, updated_at = ? WHERE user_id = ?`, [
        bio,
        skillLevel,
        goal,
        country,
        nowIso(),
        req.user!.id,
      ]);
    } else {
      await run(
        `INSERT INTO profiles (user_id, bio, skill_level, goal, country, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [req.user!.id, bio, skillLevel, goal, country, nowIso(), nowIso()],
      );
    }
    res.json({ profile: { name, bio, skillLevel, goal, country } });
  } catch (error) {
    next(error);
  }
});

accountRouter.get('/account/memory', requireAuth, async (req, res, next) => {
  try {
    const rows = await all<Record<string, any>>(
      `SELECT id, fact, created_at FROM user_memory WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`,
      [req.user!.id],
    );
    res.json({ memory: rows.map((r) => ({ id: String(r.id), fact: String(r.fact), createdAt: String(r.created_at) })) });
  } catch (error) {
    next(error);
  }
});

accountRouter.post('/account/memory', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const fact = str(req.body?.fact, 300).trim();
    if (fact.length < 3) {
      throw badRequest('fact_required', 'Describe the preference to remember.', 'ഓർമ്മിക്കേണ്ട മുൻഗണന വിവരിക്കുക.');
    }
    const count = await all<{ id: string }>(`SELECT id FROM user_memory WHERE user_id = ?`, [req.user!.id]);
    if (count.length >= 50) {
      throw badRequest(
        'memory_full',
        'Memory is full (50 items). Delete an entry before adding more.',
        'മെമ്മറി നിറഞ്ഞു (50 ഇനങ്ങൾ). കൂടുതൽ ചേർക്കുന്നതിന് മുമ്പ് ഒന്ന് ഇല്ലാതാക്കുക.',
      );
    }
    const id = uid();
    await run(`INSERT INTO user_memory (id, user_id, fact, created_at) VALUES (?, ?, ?, ?)`, [id, req.user!.id, fact, nowIso()]);
    res.status(201).json({ item: { id, fact, createdAt: nowIso() } });
  } catch (error) {
    next(error);
  }
});

accountRouter.delete('/account/memory/:id', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await run(`DELETE FROM user_memory WHERE id = ? AND user_id = ?`, [req.params.id, req.user!.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

accountRouter.get('/account/sessions', requireAuth, async (req, res, next) => {
  try {
    const rows = await all<Record<string, any>>(
      `SELECT id, ip, user_agent, created_at, expires_at, revoked_at FROM sessions
       WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 20`,
      [req.user!.id],
    );
    res.json({
      sessions: rows.map((r) => ({
        id: String(r.id).slice(0, 12),
        ip: String(r.ip ?? ''),
        userAgent: str(r.user_agent, 200),
        createdAt: String(r.created_at),
        expiresAt: String(r.expires_at),
      })),
    });
  } catch (error) {
    next(error);
  }
});

accountRouter.delete('/account/sessions', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await revokeUserSessions(req.user!.id);
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'account.sessions_revoked',
      targetType: 'user',
      targetId: req.user!.id,
      ip: clientIp(req),
    });
    res.json({ ok: true, signedOut: true, csrfCookie: CSRF_COOKIE });
  } catch (error) {
    next(error);
  }
});

accountRouter.get('/account/export', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const user = await one<Record<string, any>>(
      `SELECT id, email, name, role, status, email_verified, created_at, last_login_at FROM users WHERE id = ?`,
      [userId],
    );
    const profile = await one<Record<string, any>>(`SELECT bio, skill_level, goal, country FROM profiles WHERE user_id = ?`, [userId]);
    const settings = await one<Record<string, any>>(
      `SELECT theme, language, notifications, ai_style, memory_enabled, save_history FROM user_settings WHERE user_id = ?`,
      [userId],
    );
    const memory = await all<Record<string, any>>(`SELECT fact, created_at FROM user_memory WHERE user_id = ?`, [userId]);
    const conversations = await all<Record<string, any>>(
      `SELECT id, title, mode, created_at, updated_at FROM conversations WHERE user_id = ?`,
      [userId],
    );
    const messages = await all<Record<string, any>>(
      `SELECT conversation_id, role, content, model, created_at FROM messages WHERE user_id = ? ORDER BY created_at ASC`,
      [userId],
    );
    const progress = await all<Record<string, any>>(
      `SELECT course_id, lesson_id, status, completed_at FROM learning_progress WHERE user_id = ?`,
      [userId],
    );
    const attempts = await all<Record<string, any>>(
      `SELECT quiz_id, score, total, passed, created_at FROM quiz_attempts WHERE user_id = ?`,
      [userId],
    );
    const submissions = await all<Record<string, any>>(
      `SELECT challenge_id, correct, points, created_at FROM ctf_submissions WHERE user_id = ?`,
      [userId],
    );
    const certificates = await all<Record<string, any>>(
      `SELECT course_id, code, score, issued_at FROM certificates WHERE user_id = ?`,
      [userId],
    );
    const payload = {
      exportedAt: nowIso(),
      application: 'MJ CYBER AI',
      user,
      profile,
      settings,
      memory,
      conversations,
      messages,
      learningProgress: progress,
      quizAttempts: attempts,
      ctfSubmissions: submissions,
      certificates,
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="mj-cyber-ai-export-${userId.slice(0, 8)}.json"`);
    res.send(safeJsonStringify(payload));
    await audit({
      actorId: userId,
      actorEmail: req.user!.email,
      action: 'account.data_exported',
      targetType: 'user',
      targetId: userId,
      ip: clientIp(req),
    });
  } catch (error) {
    next(error);
  }
});

accountRouter.delete('/account', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirm = str(req.body?.confirm, 40).trim().toUpperCase();
    if (confirm !== 'DELETE') {
      throw badRequest('confirm_required', 'Type DELETE to confirm.', 'സ്ഥിരീകരിക്കാൻ DELETE എന്ന് ടൈപ്പ് ചെയ്യുക.');
    }
    const row = await one<{ password_hash: string }>(`SELECT password_hash FROM users WHERE id = ?`, [req.user!.id]);
    const ok = row ? verifyPasswordless(password, row.password_hash) : false;
    if (!ok) {
      throw badRequest('wrong_password', 'Password is incorrect.', 'പാസ്‌വേഡ് തെറ്റാണ്.');
    }
    const userId = req.user!.id;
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
      actorEmail: req.user!.email,
      action: 'account.deleted',
      targetType: 'user',
      targetId: userId,
      ip: clientIp(req),
    });
    res.json({ ok: true, deleted: true });
  } catch (error) {
    next(error);
  }
});

export const accountHelpers = { hashPassword, HttpError };
