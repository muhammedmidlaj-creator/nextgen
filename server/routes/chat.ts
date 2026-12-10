import { Router } from 'express';
import { requireAuth, requireCsrf } from '../auth';
import { userRateLimit } from '../security';
import { all, one, run } from '../db';
import { HttpError, badRequest, nowIso, oneOf, parseJson, str, toBoolInt, toInt, uid } from '../util';
import {
  aiStatus,
  generateReply,
  logUsage,
  screenPrompt,
  type AiStyle,
  type ChatTurn,
  type Language,
  type StreamEvent,
} from '../ai';
import { MAX_UPLOAD_BYTES } from '../config';

export const chatRouter = Router();

const MODES = ['assistant', 'termux', 'linux', 'networking', 'hacking', 'web', 'python', 'review'] as const;
type Mode = (typeof MODES)[number];

const LANGUAGES: Language[] = ['ml', 'en', 'both'];
const STYLES: AiStyle[] = ['balanced', 'concise', 'detailed', 'beginner'];

interface Attachment {
  name: string;
  mimeType: string;
  kind: 'text' | 'image';
  text?: string;
  dataUrl?: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  attachments: string;
  model: string;
  is_demo: number;
  created_at: string;
}

function parseAttachments(raw: unknown): Attachment[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: Attachment[] = [];
  let total = 0;
  for (const item of list.slice(0, 4)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const kind = record.kind === 'image' ? 'image' : 'text';
    const name = str(record.name, 120).trim() || (kind === 'image' ? 'screenshot' : 'attachment.txt');
    const mimeType = str(record.mimeType, 100).trim() || (kind === 'image' ? 'image/png' : 'text/plain');
    if (kind === 'image') {
      const dataUrl = typeof record.dataUrl === 'string' ? record.dataUrl : '';
      if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
        throw badRequest(
          'invalid_image',
          'Images must be PNG, JPEG, WEBP or GIF uploads.',
          'ചിത്രങ്ങൾ PNG, JPEG, WEBP അല്ലെങ്കിൽ GIF ആയിരിക്കണം.',
        );
      }
      if (dataUrl.length > 1_600_000) {
        throw badRequest('image_too_large', 'Image is too large (max 1.2 MB).', 'ചിത്രം വളരെ വലുതാണ് (പരമാവധി 1.2 MB).');
      }
      total += dataUrl.length;
      out.push({ name, mimeType, kind, dataUrl });
    } else {
      const text = str(record.text, 120_000);
      total += text.length;
      if (text.trim().length === 0) continue;
      out.push({ name, mimeType, kind, text });
    }
  }
  if (total > MAX_UPLOAD_BYTES) {
    throw badRequest(
      'attachments_too_large',
      'Attachments are too large. Keep the total under 2 MB.',
      'അറ്റാച്ച്മെന്റുകൾ വളരെ വലുതാണ്. ആകെ 2 MB-യിൽ താഴെയാക്കുക.',
    );
  }
  return out;
}

function storedAttachments(attachments: Attachment[]): string {
  return JSON.stringify(
    attachments.map((a) => ({
      name: a.name,
      mimeType: a.mimeType,
      kind: a.kind,
      chars: a.kind === 'text' ? (a.text ?? '').length : undefined,
      dataUrl: a.kind === 'image' ? a.dataUrl : undefined,
      text: a.kind === 'text' ? a.text : undefined,
    })),
  );
}

function publicMessage(row: MessageRow) {
  const attachments = parseJson<Attachment[]>(row.attachments, []).map((a) => ({
    name: a.name,
    mimeType: a.mimeType,
    kind: a.kind,
    chars: a.kind === 'text' ? (a.text ?? '').length : undefined,
    dataUrl: a.kind === 'image' ? a.dataUrl : undefined,
    text: a.kind === 'text' ? a.text : undefined,
  }));
  return {
    id: row.id,
    role: row.role === 'assistant' ? 'assistant' : 'user',
    content: row.content,
    model: row.model,
    isDemo: Number(row.is_demo) === 1,
    attachments,
    createdAt: row.created_at,
  };
}

async function userSettings(userId: string): Promise<{ language: Language; style: AiStyle; memoryEnabled: boolean; saveHistory: boolean }> {
  const row = await one<Record<string, any>>(
    `SELECT language, ai_style, memory_enabled, save_history FROM user_settings WHERE user_id = ?`,
    [userId],
  );
  return {
    language: oneOf<Language>(row?.language, LANGUAGES, 'both'),
    style: oneOf<AiStyle>(row?.ai_style, STYLES, 'balanced'),
    memoryEnabled: row ? Number(row.memory_enabled) === 1 : true,
    saveHistory: row ? Number(row.save_history) === 1 : true,
  };
}

async function memoryFacts(userId: string, enabled: boolean): Promise<string[]> {
  if (!enabled) return [];
  const rows = await all<{ fact: string }>(
    `SELECT fact FROM user_memory WHERE user_id = ? ORDER BY created_at DESC LIMIT 12`,
    [userId],
  );
  return rows.map((r) => r.fact);
}

async function ownedConversation(userId: string, conversationId: string) {
  const row = await one<Record<string, any>>(
    `SELECT id, title, mode, model, pinned, archived, created_at, updated_at
     FROM conversations WHERE id = ? AND user_id = ?`,
    [conversationId, userId],
  );
  if (!row) {
    throw new HttpError(404, 'not_found', 'Conversation not found.', 'സംഭാഷണം കണ്ടെത്തിയില്ല.');
  }
  return {
    id: String(row.id),
    title: String(row.title),
    mode: String(row.mode),
    model: String(row.model),
    pinned: Number(row.pinned) === 1,
    archived: Number(row.archived) === 1,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function titleFromMessage(message: string): string {
  const cleaned = message.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New chat';
  return cleaned.length > 70 ? `${cleaned.slice(0, 70)}…` : cleaned;
}

chatRouter.get('/ai/status', requireAuth, async (req, res, next) => {
  try {
    const status = await aiStatus(req.user!.id);
    const settings = await userSettings(req.user!.id);
    res.json({ ...status, language: settings.language, style: settings.style });
  } catch (error) {
    next(error);
  }
});

chatRouter.get('/conversations', requireAuth, async (req, res, next) => {
  try {
    const includeArchived = req.query.archived === '1';
    const rows = await all<Record<string, any>>(
      `SELECT c.id, c.title, c.mode, c.model, c.pinned, c.archived, c.created_at, c.updated_at,
              (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
              (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
       FROM conversations c
       WHERE c.user_id = ? ${includeArchived ? '' : 'AND c.archived = 0'}
       ORDER BY c.pinned DESC, c.updated_at DESC
       LIMIT 200`,
      [req.user!.id],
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
        updatedAt: String(row.updated_at),
      })),
    });
  } catch (error) {
    next(error);
  }
});

chatRouter.post('/conversations', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const title = str(req.body?.title, 120).trim() || 'New chat';
    const mode = oneOf<Mode>(req.body?.mode, MODES, 'assistant');
    const id = uid();
    const now = nowIso();
    await run(
      `INSERT INTO conversations (id, user_id, title, mode, model, pinned, archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, '', 0, 0, ?, ?)`,
      [id, req.user!.id, title, mode, now, now],
    );
    res.status(201).json({ conversation: await ownedConversation(req.user!.id, id) });
  } catch (error) {
    next(error);
  }
});

chatRouter.get('/conversations/:id', requireAuth, async (req, res, next) => {
  try {
    const conversation = await ownedConversation(req.user!.id, String(req.params.id));
    const messages = await all<MessageRow>(
      `SELECT id, conversation_id, role, content, attachments, model, is_demo, created_at
       FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC LIMIT 500`,
      [conversation.id],
    );
    res.json({ conversation, messages: messages.map(publicMessage) });
  } catch (error) {
    next(error);
  }
});

chatRouter.patch('/conversations/:id', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const conversation = await ownedConversation(req.user!.id, String(req.params.id));
    const updates: string[] = [];
    const params: unknown[] = [];
    if (req.body?.title !== undefined) {
      const title = str(req.body.title, 120).trim();
      if (!title) throw badRequest('title_required', 'Enter a title.', 'ഒരു ശീർഷകം നൽകുക.');
      updates.push('title = ?');
      params.push(title);
    }
    if (req.body?.pinned !== undefined) {
      updates.push('pinned = ?');
      params.push(toBoolInt(req.body.pinned));
    }
    if (req.body?.archived !== undefined) {
      updates.push('archived = ?');
      params.push(toBoolInt(req.body.archived));
    }
    if (updates.length === 0) {
      res.json({ conversation });
      return;
    }
    updates.push('updated_at = ?');
    params.push(nowIso(), conversation.id, req.user!.id);
    await run(`UPDATE conversations SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);
    res.json({ conversation: await ownedConversation(req.user!.id, conversation.id) });
  } catch (error) {
    next(error);
  }
});

chatRouter.delete('/conversations/:id', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const conversation = await ownedConversation(req.user!.id, String(req.params.id));
    await run(`DELETE FROM messages WHERE conversation_id = ? AND user_id = ?`, [conversation.id, req.user!.id]);
    await run(`DELETE FROM conversations WHERE id = ? AND user_id = ?`, [conversation.id, req.user!.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

chatRouter.delete('/conversations/:id/messages', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const conversation = await ownedConversation(req.user!.id, String(req.params.id));
    await run(`DELETE FROM messages WHERE conversation_id = ? AND user_id = ?`, [conversation.id, req.user!.id]);
    await run(`UPDATE conversations SET title = 'New chat', updated_at = ? WHERE id = ?`, [nowIso(), conversation.id]);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/chat — streams Server-Sent Events:
 *   {type:'meta', conversationId, userMessageId, assistantMessageId, model, demo}
 *   {type:'delta', text}
 *   {type:'done', messageId, model, demo, status, tokens}
 *   {type:'error', messageEn, messageMl, code}
 */
chatRouter.post(
  '/chat',
  requireAuth,
  requireCsrf,
  userRateLimit({ name: 'chat', limit: 20, windowMs: 60_000 }),
  async (req, res, next) => {
    try {
      const userId = req.user!.id;
      const regenerate = req.body?.regenerate === true;
      const settings = await userSettings(userId);
      const language = oneOf<Language>(req.body?.language, LANGUAGES, settings.language);
      const style = oneOf<AiStyle>(req.body?.style, STYLES, settings.style);
      const mode = oneOf<Mode>(req.body?.mode, MODES, 'assistant');
      const incoming = str(req.body?.message, 8000);
      const attachments = parseAttachments(req.body?.attachments);

      if (!regenerate && incoming.trim().length === 0 && attachments.length === 0) {
        throw badRequest('message_required', 'Type a question first.', 'ആദ്യം ഒരു ചോദ്യം ടൈപ്പ് ചെയ്യുക.');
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
          [conversationId, userId, titleFromMessage(incoming), mode, now, now],
        );
      }

      if (regenerate) {
        const last = await one<MessageRow>(
          `SELECT id, conversation_id, role, content, attachments, model, is_demo, created_at
           FROM messages WHERE conversation_id = ? AND user_id = ?
           ORDER BY created_at DESC, rowid DESC LIMIT 1`,
          [conversationId, userId],
        );
        if (last && last.role === 'assistant') {
          await run(`DELETE FROM messages WHERE id = ?`, [last.id]);
        }
      }

      const historyRows = await all<MessageRow>(
        `SELECT id, conversation_id, role, content, attachments, model, is_demo, created_at
         FROM messages WHERE conversation_id = ? AND user_id = ?
         ORDER BY created_at DESC, rowid DESC LIMIT 24`,
        [conversationId, userId],
      );
      const history = historyRows.reverse();

      const lastUser = [...history].reverse().find((m) => m.role === 'user');
      if (!lastUser) {
        throw badRequest(
          'nothing_to_regenerate',
          'There is no question in this conversation to answer.',
          'ഈ സംഭാഷണത്തിൽ മറുപടി നൽകാൻ ചോദ്യമില്ല.',
        );
      }

      let userMessageId: string | null = null;
      if (!regenerate) {
        userMessageId = uid();
        await run(
          `INSERT INTO messages (id, conversation_id, user_id, role, content, attachments, model, tokens, is_demo, created_at)
           VALUES (?, ?, ?, 'user', ?, ?, '', 0, 0, ?)`,
          [userMessageId, conversationId, userId, incoming, storedAttachments(attachments), nowIso()],
        );
        await run(`UPDATE conversations SET updated_at = ?, mode = ? WHERE id = ?`, [nowIso(), mode, conversationId]);
      }

      const screenSource = [incoming, ...attachments.map((a) => (a.kind === 'text' ? a.text ?? '' : a.name))].join('\n');
      const screen = screenPrompt(screenSource);

      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const send = (event: Record<string, unknown>): void => {
        if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`);
      };

      const heartbeat = setInterval(() => {
        if (!res.writableEnded) res.write(': keep-alive\n\n');
      }, 15_000);
      heartbeat.unref?.();

      const assistantMessageId = uid();
      const status = await aiStatus(userId);
      const memory = await memoryFacts(userId, settings.memoryEnabled);

      send({
        type: 'meta',
        conversationId,
        userMessageId,
        assistantMessageId,
        model: status.model,
        demo: status.demoMode,
        remaining: status.remaining,
      });

      const controller = new AbortController();
      req.on('close', () => controller.abort());

      const finish = async (content: string, model: string, demo: boolean, statusText: string, tokens: number) => {
        const text = content.trim();
        if (text.length > 0 && settings.saveHistory) {
          await run(
            `INSERT INTO messages (id, conversation_id, user_id, role, content, attachments, model, tokens, is_demo, created_at)
             VALUES (?, ?, ?, 'assistant', ?, '[]', ?, ?, ?, ?)`,
            [assistantMessageId, conversationId, userId, text, model, tokens, demo ? 1 : 0, nowIso()],
          );
          await run(`UPDATE conversations SET updated_at = ?, model = ? WHERE id = ?`, [nowIso(), model, conversationId]);
          const count = await one<{ c: number }>(`SELECT COUNT(*) AS c FROM messages WHERE conversation_id = ?`, [conversationId]);
          if (count && Number(count.c) <= 2) {
            await run(`UPDATE conversations SET title = ? WHERE id = ? AND title IN ('New chat', '')`, [
              titleFromMessage(text || incoming),
              conversationId,
            ]);
          }
        }
        send({ type: 'done', messageId: text.length > 0 ? assistantMessageId : null, model, demo, status: statusText, tokens });
        clearInterval(heartbeat);
        res.end();
      };

      if (!screen.allowed) {
        const refusal =
          language === 'ml'
            ? `## സുരക്ഷാ മാർഗനിർദ്ദേശം\n\n${screen.redirectMl}`
            : language === 'en'
              ? `## Safety guidance\n\n${screen.redirectEn}`
              : `## Safety guidance\n\n${screen.redirectEn}\n\n---\n\n## സുരക്ഷാ മാർഗനിർദ്ദേശം\n\n${screen.redirectMl}`;
        send({ type: 'delta', text: refusal });
        await logUsage({
          userId,
          provider: 'guard',
          model: 'safety-guard',
          kind: 'chat',
          promptTokens: 0,
          outputTokens: 0,
          latencyMs: 0,
          status: 'blocked',
        });
        await finish(refusal, 'safety-guard', true, 'blocked', 0);
        return;
      }

      if (!status.demoMode && status.remaining <= 0) {
        const messageEn = `Daily AI limit reached (${status.dailyLimit} requests). Learning content, labs and the toolkit still work; the limit resets at 00:00 UTC or can be raised by an owner in Settings → AI.`;
        const messageMl = `ദൈനംദിന AI പരിധി കഴിഞ്ഞു (${status.dailyLimit} അഭ്യർത്ഥനകൾ). പഠന ഉള്ളടക്കം, ലാബുകൾ, ടൂൾകിറ്റ് എന്നിവ ഇപ്പോഴും പ്രവർത്തിക്കും; പരിധി 00:00 UTC-യിൽ പുതുക്കും.`;
        send({ type: 'error', code: 'limit_reached', messageEn, messageMl });
        clearInterval(heartbeat);
        res.end();
        return;
      }

      const turns: ChatTurn[] = history
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => {
          if (m.role === 'user') {
            const parts = [m.content];
            const files = parseJson<Attachment[]>(m.attachments, []);
            for (const file of files) {
              if (file.kind === 'text' && file.text) {
                parts.push(`\n\n--- Attached file: ${file.name} ---\n${file.text.slice(0, 60_000)}`);
              }
            }
            return { role: 'user' as const, content: parts.join('') };
          }
          return { role: 'assistant' as const, content: m.content };
        });

      const images = parseJson<Attachment[]>(lastUser.attachments, [])
        .filter((a) => a.kind === 'image' && a.dataUrl)
        .map((a) => ({ mimeType: a.mimeType, dataUrl: a.dataUrl! }));

      let produced = '';
      const started = Date.now();
      let finalModel = status.model;
      let finalDemo = status.demoMode;
      let finalStatus = 'ok';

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
          images,
        })) {
          const evt = event as StreamEvent & { images?: unknown };
          void evt.images;
          if (event.type === 'delta') {
            produced += event.text;
            send({ type: 'delta', text: event.text });
          } else if (event.type === 'done') {
            finalModel = event.model;
            finalDemo = event.demo;
            finalStatus = event.status;
          } else if (event.type === 'error') {
            finalStatus = 'error';
            send({ type: 'error', code: 'provider_error', messageEn: event.messageEn, messageMl: event.messageMl });
          }
        }
      } finally {
        await logUsage({
          userId,
          provider: finalDemo ? 'demo' : 'gemini',
          model: finalModel,
          kind: 'chat',
          promptTokens: turns.reduce((sum, t) => sum + Math.ceil(t.content.length / 4), 0),
          outputTokens: Math.ceil(produced.length / 4),
          latencyMs: Date.now() - started,
          status: finalStatus,
        });
      }

      if (produced.trim().length === 0 && finalStatus === 'error') {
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
              type: 'error',
              code: 'server_error',
              messageEn: 'The reply stopped unexpectedly. Please retry.',
              messageMl: 'മറുപടി അപ്രതീക്ഷിതമായി നിലച്ചു. വീണ്ടും ശ്രമിക്കുക.',
            })}\n\n`,
          );
          res.end();
        } catch {
          /* connection already closed */
        }
        return;
      }
      next(error);
    }
  },
);

chatRouter.get('/usage/summary', requireAuth, async (req, res, next) => {
  try {
    const days = toInt(req.query.days, 7, 1, 30);
    const rows = await all<Record<string, any>>(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS requests, SUM(output_tokens) AS output_tokens
       FROM api_usage WHERE user_id = ? GROUP BY substr(created_at, 1, 10)
       ORDER BY day DESC LIMIT ?`,
      [req.user!.id, days],
    );
    res.json({
      days: rows
        .map((r) => ({ day: String(r.day), requests: Number(r.requests ?? 0), outputTokens: Number(r.output_tokens ?? 0) }))
        .reverse(),
    });
  } catch (error) {
    next(error);
  }
});
