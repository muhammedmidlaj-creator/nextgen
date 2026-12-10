import { Router } from 'express';
import { hashPassword, requireAuth, requireCsrf, requireRole, revokeUserSessions } from '../auth';
import { APP_URL, DATABASE_URL, IS_PROD, OWNER_EMAIL, aiKeyPresent, emailConfigured } from '../config';
import { all, one, run, scalar } from '../db';
import { aiSettings, aiStatus, usageToday } from '../ai';
import { audit, clientIp, resetRateLimits, userRateLimit } from '../security';
import { HttpError, badRequest, nowIso, oneOf, parseJson, safeJsonStringify, startOfUtcDayIso, str, toInt, uid } from '../util';

export const adminRouter = Router();

const ROLES = ['user', 'moderator', 'admin', 'owner'] as const;
const STATUSES = ['active', 'suspended'] as const;

function masked(value: string | undefined): string {
  if (!value) return '';
  return value.length <= 6 ? '••••••' : `${value.slice(0, 3)}••••${value.slice(-2)}`;
}

adminRouter.get('/admin/overview', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const dayStart = startOfUtcDayIso();
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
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
      labs,
    ] = await Promise.all([
      scalar<number>(`SELECT COUNT(*) FROM users`),
      scalar<number>(`SELECT COUNT(*) FROM users WHERE status = 'active'`),
      scalar<number>(`SELECT COUNT(*) FROM users WHERE status = 'suspended'`),
      scalar<number>(`SELECT COUNT(*) FROM users WHERE created_at >= ?`, [weekAgo]),
      scalar<number>(`SELECT COUNT(*) FROM conversations`),
      scalar<number>(`SELECT COUNT(*) FROM messages`),
      scalar<number>(`SELECT COUNT(*) FROM api_usage WHERE created_at >= ?`, [dayStart]),
      scalar<number>(`SELECT COUNT(*) FROM code_reviews`),
      scalar<number>(`SELECT COUNT(DISTINCT user_id || ':' || challenge_id) FROM ctf_submissions WHERE correct = 1`),
      scalar<number>(`SELECT COUNT(*) FROM quiz_attempts`),
      scalar<number>(`SELECT COUNT(*) FROM certificates`),
      scalar<number>(`SELECT COUNT(*) FROM lab_sessions`),
    ]);
    const recentUsers = await all<Record<string, any>>(
      `SELECT id, email, name, role, status, created_at FROM users ORDER BY created_at DESC LIMIT 5`,
    );
    const recentAudit = await all<Record<string, any>>(
      `SELECT action, actor_email, target_type, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 8`,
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
        labSessions: Number(labs ?? 0),
      },
      ai: { provider: settings.provider, model: settings.model, configured: aiKeyPresent },
      email: { configured: emailConfigured, ownerEmail: OWNER_EMAIL || null },
      database: { kind: DATABASE_URL ? 'postgres' : 'sqlite', persistent: Boolean(DATABASE_URL) },
      recentUsers: recentUsers.map((u) => ({
        id: String(u.id),
        email: String(u.email),
        name: str(u.name, 80),
        role: String(u.role),
        status: String(u.status),
        createdAt: String(u.created_at),
      })),
      recentAudit: recentAudit.map((a) => ({
        action: String(a.action),
        actorEmail: String(a.actor_email ?? ''),
        targetType: String(a.target_type ?? ''),
        createdAt: String(a.created_at),
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/admin/users', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const q = str(req.query.q, 100).trim();
    const page = Math.max(1, toInt(req.query.page, 1));
    const perPage = 20;
    const like = `%${q.toLowerCase()}%`;
    const where = q ? `WHERE LOWER(email) LIKE ? OR LOWER(name) LIKE ?` : '';
    const params = q ? [like, like] : [];
    const rows = await all<Record<string, any>>(
      `SELECT id, email, name, role, status, email_verified, created_at, last_login_at FROM users ${where}
       ORDER BY created_at DESC LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
      params,
    );
    const total = await scalar<number>(`SELECT COUNT(*) FROM users ${where}`, params);
    res.json({
      users: rows.map((u) => ({
        id: String(u.id),
        email: String(u.email),
        name: str(u.name, 80),
        role: String(u.role),
        status: String(u.status),
        emailVerified: Number(u.email_verified) === 1,
        createdAt: String(u.created_at),
        lastLoginAt: u.last_login_at ? String(u.last_login_at) : null,
      })),
      total: Number(total ?? 0),
      page,
      perPage,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch('/admin/users/:id', requireAuth, requireRole('admin'), requireCsrf, async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const target = await one<Record<string, any>>(`SELECT * FROM users WHERE id = ?`, [targetId]);
    if (!target) {
      throw new HttpError(404, 'user_not_found', 'User not found.', 'ഉപയോക്താവിനെ കണ്ടെത്തിയില്ല.');
    }
    if (targetId === req.user!.id) {
      throw badRequest(
        'self_modification',
        'You cannot change your own role or status.',
        'നിങ്ങളുടെ സ്വന്തം റോളോ സ്റ്റാറ്റസോ മാറ്റാൻ കഴിയില്ല.',
      );
    }
    const isOwner = req.user!.role === 'owner';
    let role = String(target.role);
    let status = String(target.status);
    if (req.body?.role !== undefined) {
      const nextRole = oneOf(req.body.role, ROLES, 'user');
      if (!isOwner && (nextRole === 'owner' || nextRole === 'admin' || String(target.role) === 'owner')) {
        throw new HttpError(
          403,
          'owner_required',
          'Only the owner can manage admin and owner roles.',
          'അഡ്മിൻ, ഓണർ റോളുകൾ കൈകാര്യം ചെയ്യാൻ ഓണറിന് മാത്രമേ കഴിയൂ.',
        );
      }
      role = nextRole;
    }
    if (req.body?.status !== undefined) {
      status = oneOf(req.body.status, STATUSES, 'active');
      if (!isOwner && String(target.role) === 'owner') {
        throw new HttpError(403, 'owner_required', 'Only the owner can suspend the owner account.', 'ഓണർ അക്കൗണ്ട് സസ്പെൻഡ് ചെയ്യാൻ ഓണറിന് മാത്രമേ കഴിയൂ.');
      }
    }
    await run(`UPDATE users SET role = ?, status = ?, updated_at = ? WHERE id = ?`, [role, status, nowIso(), targetId]);
    if (status === 'suspended') {
      await revokeUserSessions(targetId);
    }
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'admin.user_updated',
      targetType: 'user',
      targetId,
      meta: { role, status, previousRole: target.role, previousStatus: target.status },
      ip: clientIp(req),
    });
    res.json({ user: { id: targetId, role, status } });
  } catch (error) {
    next(error);
  }
});

adminRouter.post('/admin/users/:id/reset-password', requireAuth, requireRole('admin'), requireCsrf, async (req, res, next) => {
  try {
    const targetId = String(req.params.id);
    const target = await one<Record<string, any>>(`SELECT id, email, role FROM users WHERE id = ?`, [targetId]);
    if (!target) {
      throw new HttpError(404, 'user_not_found', 'User not found.', 'ഉപയോക്താവിനെ കണ്ടെത്തിയില്ല.');
    }
    if (String(target.role) === 'owner' && req.user!.role !== 'owner') {
      throw new HttpError(403, 'owner_required', 'Only the owner can reset the owner password.', 'ഓണർ പാസ്‌വേഡ് പുനഃസജ്ജമാക്കാൻ ഓണറിന് മാത്രമേ കഴിയൂ.');
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 12) {
      throw badRequest('weak_password', 'Use at least 12 characters.', 'കുറഞ്ഞത് 12 അക്ഷരങ്ങൾ ഉപയോഗിക്കുക.');
    }
    await run(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [hashPassword(password), nowIso(), targetId]);
    await revokeUserSessions(targetId);
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'admin.password_reset',
      targetType: 'user',
      targetId,
      ip: clientIp(req),
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/admin/audit', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const limit = Math.min(200, Math.max(10, toInt(req.query.limit, 50)));
    const action = str(req.query.action, 60).trim();
    const where = action ? `WHERE action LIKE ?` : '';
    const params = action ? [`%${action}%`] : [];
    const rows = await all<Record<string, any>>(
      `SELECT id, actor_email, action, target_type, target_id, meta, ip, created_at FROM audit_logs ${where}
       ORDER BY created_at DESC LIMIT ${limit}`,
      params,
    );
    res.json({
      logs: rows.map((r) => ({
        id: String(r.id),
        actorEmail: String(r.actor_email ?? ''),
        action: String(r.action),
        targetType: String(r.target_type ?? ''),
        targetId: r.target_id ? String(r.target_id) : null,
        meta: parseJson(r.meta, null),
        ip: String(r.ip ?? ''),
        createdAt: String(r.created_at),
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/admin/usage', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const days = Math.min(30, Math.max(1, toInt(req.query.days, 7)));
    const since = new Date(Date.now() - days * 86_400_000).toISOString();
    const rows = await all<Record<string, any>>(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS requests,
              SUM(CASE WHEN ok = 1 THEN 1 ELSE 0 END) AS ok_count,
              SUM(tokens) AS tokens
       FROM api_usage WHERE created_at >= ? GROUP BY substr(created_at, 1, 10) ORDER BY day ASC`,
      [since],
    );
    const byMode = await all<Record<string, any>>(
      `SELECT mode, COUNT(*) AS requests FROM api_usage WHERE created_at >= ? GROUP BY mode ORDER BY requests DESC`,
      [since],
    );
    const byUser = await all<Record<string, any>>(
      `SELECT u.email, COUNT(*) AS requests FROM api_usage a JOIN users u ON u.id = a.user_id
       WHERE a.created_at >= ? GROUP BY u.email ORDER BY requests DESC LIMIT 10`,
      [since],
    );
    res.json({
      days,
      daily: rows.map((r) => ({
        day: String(r.day),
        requests: Number(r.requests ?? 0),
        ok: Number(r.ok_count ?? 0),
        tokens: Number(r.tokens ?? 0),
      })),
      byMode: byMode.map((r) => ({ mode: String(r.mode ?? 'chat'), requests: Number(r.requests ?? 0) })),
      byUser: byUser.map((r) => ({ email: String(r.email), requests: Number(r.requests ?? 0) })),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/admin/health', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const dbOk = await scalar<number>(`SELECT 1`).then(() => true).catch(() => false);
    const status = await aiStatus(req.user!.id);
    const settings = await aiSettings();
    res.json({
      database: { ok: dbOk, kind: DATABASE_URL ? 'postgres' : 'sqlite' },
      ai: { ...status, provider: settings.provider, model: settings.model },
      email: { configured: emailConfigured },
      app: { url: APP_URL, production: IS_PROD, uptimeSeconds: Math.round(process.uptime()), node: process.version },
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/admin/settings', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const rows = await all<Record<string, any>>(`SELECT key, value FROM app_settings`);
    const map: Record<string, string> = {};
    for (const row of rows) map[String(row.key)] = String(row.value ?? '');
    const settings = await aiSettings();
    res.json({
      settings: {
        aiProvider: settings.provider,
        aiModel: settings.model,
        aiDailyLimit: settings.dailyLimit,
        aiTemperature: settings.temperature,
        defaultLanguage: oneOf(map.default_language, ['ml', 'en', 'both'] as const, 'both'),
        registrationOpen: (map.registration_open ?? '1') === '1',
        maintenanceMessage: map.maintenance_message ?? '',
      },
      keys: {
        gemini: { present: aiKeyPresent, masked: masked(process.env.GEMINI_API_KEY) },
        resend: { present: emailConfigured, masked: masked(process.env.RESEND_API_KEY) },
        sessionSecretManaged: Boolean(process.env.SESSION_SECRET),
        databaseUrlManaged: Boolean(DATABASE_URL),
      },
      ownerEmail: OWNER_EMAIL || null,
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.put('/admin/settings', requireAuth, requireRole('owner'), requireCsrf, async (req, res, next) => {
  try {
    const body = req.body ?? {};
    const current = await aiSettings();
    const provider = oneOf(body.aiProvider, ['gemini'] as const, current.provider as 'gemini');
    const model = str(body.aiModel, 80).trim() || current.model;
    const dailyLimit = Math.min(1000, Math.max(0, toInt(body.aiDailyLimit, current.dailyLimit)));
    const temperature = Math.min(1.5, Math.max(0, Number(body.aiTemperature ?? current.temperature)));
    const defaultLanguage = oneOf(body.defaultLanguage, ['ml', 'en', 'both'] as const, 'both');
    const registrationOpen = body.registrationOpen === undefined ? true : Boolean(body.registrationOpen);
    const maintenanceMessage = str(body.maintenanceMessage, 300);
    const updates: Array<[string, string]> = [
      ['ai_provider', provider],
      ['ai_model', model],
      ['ai_daily_limit', String(dailyLimit)],
      ['ai_temperature', String(Number(temperature.toFixed(2)))],
      ['default_language', defaultLanguage],
      ['registration_open', registrationOpen ? '1' : '0'],
      ['maintenance_message', maintenanceMessage],
    ];
    for (const [key, value] of updates) {
      const existing = await one<{ key: string }>(`SELECT key FROM app_settings WHERE key = ?`, [key]);
      if (existing) {
        await run(`UPDATE app_settings SET value = ?, updated_at = ? WHERE key = ?`, [value, nowIso(), key]);
      } else {
        await run(`INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`, [key, value, nowIso()]);
      }
    }
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'owner.settings_updated',
      targetType: 'app_settings',
      targetId: null,
      meta: { provider, model, dailyLimit },
      ip: clientIp(req),
    });
    res.json({ ok: true, settings: { aiProvider: provider, aiModel: model, aiDailyLimit: dailyLimit, aiTemperature: temperature } });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/admin/content', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const courses = await all<Record<string, any>>(`SELECT id, slug, title_en, title_ml, level, published, order_index FROM courses ORDER BY order_index`);
    const lessons = await all<Record<string, any>>(
      `SELECT l.id, l.slug, l.title_en, l.title_ml, l.published, c.slug AS course_slug FROM lessons l
       JOIN courses c ON c.id = l.course_id ORDER BY c.order_index, l.order_index`,
    );
    const challenges = await all<Record<string, any>>(
      `SELECT id, slug, title_en, category, difficulty, points, published FROM ctf_challenges ORDER BY points ASC`,
    );
    res.json({
      courses: courses.map((c) => ({
        id: String(c.id),
        slug: String(c.slug),
        titleEn: String(c.title_en),
        titleMl: String(c.title_ml),
        level: String(c.level),
        published: Number(c.published) === 1,
      })),
      lessons: lessons.map((l) => ({
        id: String(l.id),
        slug: String(l.slug),
        courseSlug: String(l.course_slug),
        titleEn: String(l.title_en),
        titleMl: String(l.title_ml),
        published: Number(l.published) === 1,
      })),
      challenges: challenges.map((c) => ({
        id: String(c.id),
        slug: String(c.slug),
        titleEn: String(c.title_en),
        category: String(c.category),
        difficulty: String(c.difficulty),
        points: Number(c.points),
        published: Number(c.published) === 1,
      })),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.patch('/admin/content/:kind/:id', requireAuth, requireRole('admin'), requireCsrf, async (req, res, next) => {
  try {
    const kind = oneOf(String(req.params.kind), ['course', 'lesson', 'challenge'] as const, 'course');
    const table = kind === 'course' ? 'courses' : kind === 'lesson' ? 'lessons' : 'ctf_challenges';
    const published = req.body?.published ? 1 : 0;
    await run(`UPDATE ${table} SET published = ?, updated_at = ? WHERE id = ?`, [published, nowIso(), String(req.params.id)]);
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'admin.content_published',
      targetType: kind,
      targetId: String(req.params.id),
      meta: { published },
      ip: clientIp(req),
    });
    res.json({ ok: true, published: Boolean(published) });
  } catch (error) {
    next(error);
  }
});

adminRouter.get('/admin/backup', requireAuth, requireRole('owner'), async (req, res, next) => {
  try {
    const tables = ['courses', 'modules', 'lessons', 'quizzes', 'questions', 'ctf_challenges'];
    const data: Record<string, unknown[]> = {};
    for (const table of tables) {
      data[table] = await all<Record<string, any>>(`SELECT * FROM ${table}`);
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="mj-cyber-ai-content-backup-${Date.now()}.json"`);
    res.send(safeJsonStringify({ exportedAt: nowIso(), tables: data }));
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'owner.backup_exported',
      targetType: 'content',
      targetId: null,
      ip: clientIp(req),
    });
  } catch (error) {
    next(error);
  }
});

adminRouter.post('/admin/restore', requireAuth, requireRole('owner'), requireCsrf, userRateLimit({ name: 'restore', limit: 3, windowMs: 60_000 }), async (req, res, next) => {
  try {
    const payload = req.body?.tables;
    if (!payload || typeof payload !== 'object') {
      throw badRequest('invalid_backup', 'Backup payload is invalid.', 'ബാക്ക്അപ്പ് ഡാറ്റ അസാധുവാണ്.');
    }
    const counts: Record<string, number> = {};
    for (const table of ['ctf_challenges', 'questions', 'quizzes', 'lessons', 'modules', 'courses']) {
      const rows = Array.isArray((payload as Record<string, unknown>)[table])
        ? ((payload as Record<string, unknown[]>)[table] as Array<Record<string, unknown>>)
        : [];
      if (rows.length === 0) continue;
      await run(`DELETE FROM ${table}`);
      for (const row of rows.slice(0, 2000)) {
        const keys = Object.keys(row).filter((key) => /^[a-z_]+$/.test(key));
        if (keys.length === 0) continue;
        const placeholders = keys.map(() => '?').join(', ');
        await run(
          `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders})`,
          keys.map((key) => row[key] as string | number | null),
        );
      }
      counts[table] = rows.length;
    }
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'owner.content_restored',
      targetType: 'content',
      targetId: null,
      meta: counts,
      ip: clientIp(req),
    });
    res.json({ ok: true, restored: counts });
  } catch (error) {
    next(error);
  }
});

adminRouter.post('/admin/reset-rate-limits', requireAuth, requireRole('admin'), requireCsrf, async (req, res, next) => {
  try {
    resetRateLimits();
    await audit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'admin.rate_limits_reset',
      targetType: 'system',
      targetId: null,
      ip: clientIp(req),
    });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

export const adminHelpers = { usageToday, uid };
