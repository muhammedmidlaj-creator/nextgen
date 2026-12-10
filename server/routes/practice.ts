import { Router } from 'express';
import { requireAuth, requireCsrf } from '../auth';
import { all, one, run, scalar } from '../db';
import { analyzeCode, detectLanguage } from '../analyzer';
import { audit, clientIp, userRateLimit } from '../security';
import { HttpError, badRequest, nowIso, oneOf, parseJson, safeJsonStringify, sha256Hex, str, toInt, uid } from '../util';

export const practiceRouter = Router();

/* ------------------------------------------------------------------ CTF -- */

interface ChallengeRow {
  id: string;
  slug: string;
  title_en: string;
  title_ml: string;
  category: string;
  difficulty: string;
  points: number | string;
  prompt_en: string;
  prompt_ml: string;
  artifact: string | null;
  flag_hash: string;
  hints: string;
  solution_en: string;
  solution_ml: string;
}

interface HintRow {
  en: string;
  ml: string;
}

function challengePublic(row: ChallengeRow, solved: boolean, unlocked: number) {
  const hints = parseJson<HintRow[]>(row.hints, []);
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
    hintsUnlocked: unlocked,
  };
}

async function loadChallenge(slug: string): Promise<ChallengeRow> {
  const row = await one<ChallengeRow>(`SELECT * FROM ctf_challenges WHERE slug = ? AND published = 1`, [slug]);
  if (!row) {
    throw new HttpError(404, 'challenge_not_found', 'Challenge not found.', 'ചലഞ്ച് കണ്ടെത്തിയില്ല.');
  }
  return row;
}

practiceRouter.get('/ctf/challenges', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const rows = await all<ChallengeRow>(`SELECT * FROM ctf_challenges WHERE published = 1 ORDER BY points ASC, slug ASC`);
    const solvedRows = await all<{ challenge_id: string }>(`SELECT DISTINCT challenge_id FROM ctf_submissions WHERE user_id = ? AND correct = 1`, [
      userId,
    ]);
    const hintRows = await all<{ challenge_id: string }>(`SELECT challenge_id FROM ctf_hint_unlocks WHERE user_id = ?`, [userId]);
    const solvedSet = new Set(solvedRows.map((r) => r.challenge_id));
    const hintCount = new Map<string, number>();
    for (const r of hintRows) hintCount.set(r.challenge_id, (hintCount.get(r.challenge_id) ?? 0) + 1);
    const challenges = rows.map((r) => challengePublic(r, solvedSet.has(r.id), hintCount.get(r.id) ?? 0));
    res.json({
      challenges,
      stats: {
        total: challenges.length,
        solved: challenges.filter((c) => c.solved).length,
        points: challenges.filter((c) => c.solved).reduce((sum, c) => sum + c.points, 0),
      },
    });
  } catch (error) {
    next(error);
  }
});

practiceRouter.get('/ctf/challenges/:slug', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const row = await loadChallenge(String(req.params.slug));
    const solvedRow = await one<{ id: string }>(
      `SELECT id FROM ctf_submissions WHERE user_id = ? AND challenge_id = ? AND correct = 1`,
      [userId, row.id],
    );
    const unlockedRows = await all<{ hint_index: number }>(
      `SELECT hint_index FROM ctf_hint_unlocks WHERE user_id = ? AND challenge_id = ? ORDER BY hint_index ASC`,
      [userId, row.id],
    );
    const hints = parseJson<HintRow[]>(row.hints, []);
    const unlocked = new Set(unlockedRows.map((r) => Number(r.hint_index)));
    const solved = Boolean(solvedRow);
    const attempts = await scalar<number>(
      `SELECT COUNT(*) FROM ctf_submissions WHERE user_id = ? AND challenge_id = ?`,
      [userId, row.id],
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
          ml: unlocked.has(index) || solved ? hint.ml : null,
        })),
        solutionEn: solved ? row.solution_en : null,
        solutionMl: solved ? row.solution_ml : null,
      },
    });
  } catch (error) {
    next(error);
  }
});

practiceRouter.post('/ctf/challenges/:slug/hint', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const row = await loadChallenge(String(req.params.slug));
    const hints = parseJson<HintRow[]>(row.hints, []);
    const index = toInt(req.body?.index, -1);
    if (index < 0 || index >= hints.length) {
      throw badRequest('invalid_hint', 'That hint does not exist.', 'ആ സൂചന നിലവിലില്ല.');
    }
    const existing = await one<{ id: string }>(
      `SELECT id FROM ctf_hint_unlocks WHERE user_id = ? AND challenge_id = ? AND hint_index = ?`,
      [userId, row.id, index],
    );
    if (!existing) {
      await run(
        `INSERT INTO ctf_hint_unlocks (id, user_id, challenge_id, hint_index, created_at) VALUES (?, ?, ?, ?, ?)`,
        [uid(), userId, row.id, index, nowIso()],
      );
    }
    res.json({ hint: { index, en: hints[index].en, ml: hints[index].ml } });
  } catch (error) {
    next(error);
  }
});

practiceRouter.post('/ctf/challenges/:slug/submit', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const row = await loadChallenge(String(req.params.slug));
    const flag = str(req.body?.flag, 200).trim();
    if (!flag) {
      throw badRequest('flag_required', 'Enter a flag to submit.', 'സമർപ്പിക്കാൻ ഒരു ഫ്ലാഗ് നൽകുക.');
    }
    const alreadySolved = await one<{ id: string }>(
      `SELECT id FROM ctf_submissions WHERE user_id = ? AND challenge_id = ? AND correct = 1`,
      [userId, row.id],
    );
    const correct = sha256Hex(flag.toLowerCase()) === row.flag_hash;
    const points = correct && !alreadySolved ? Number(row.points) : 0;
    await run(
      `INSERT INTO ctf_submissions (id, user_id, challenge_id, submitted_flag, correct, points, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [uid(), userId, row.id, flag.slice(0, 200), correct ? 1 : 0, points, nowIso()],
    );
    if (correct) {
      await audit({
        actorId: userId,
        actorEmail: req.user!.email,
        action: 'ctf.solved',
        targetType: 'ctf_challenge',
        targetId: row.id,
        meta: { slug: row.slug, points },
        ip: clientIp(req),
      });
    }
    const hints = parseJson<HintRow[]>(row.hints, []);
    res.json({
      correct,
      alreadySolved: Boolean(alreadySolved),
      points,
      messageEn: correct
        ? alreadySolved
          ? 'Correct flag — you already solved this challenge.'
          : `Correct flag! +${points} points.`
        : 'That flag is not correct. Review the hints and try again.',
      messageMl: correct
        ? alreadySolved
          ? 'ശരിയായ ഫ്ലാഗ് — ഈ ചലഞ്ച് നിങ്ങൾ നേരത്തെ പരിഹരിച്ചിട്ടുണ്ട്.'
          : `ശരിയായ ഫ്ലാഗ്! +${points} പോയിന്റുകൾ.`
        : 'ഫ്ലാഗ് ശരിയല്ല. സൂചനകൾ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.',
      solutionEn: correct ? row.solution_en : null,
      solutionMl: correct ? row.solution_ml : null,
      hintTotal: hints.length,
    });
  } catch (error) {
    next(error);
  }
});

practiceRouter.get('/ctf/leaderboard', requireAuth, async (req, res, next) => {
  try {
    const rows = await all<Record<string, any>>(
      `SELECT u.id, u.name, SUM(s.points) AS points, COUNT(DISTINCT s.challenge_id) AS solved
       FROM ctf_submissions s JOIN users u ON u.id = s.user_id
       WHERE s.correct = 1
       GROUP BY u.id, u.name
       ORDER BY points DESC, solved DESC
       LIMIT 20`,
    );
    res.json({
      leaderboard: rows.map((r, index) => ({
        rank: index + 1,
        name: str(r.name, 80) || 'Learner',
        points: Number(r.points ?? 0),
        solved: Number(r.solved ?? 0),
        isYou: r.id === req.user!.id,
      })),
    });
  } catch (error) {
    next(error);
  }
});

/* --------------------------------------------------------------- tools -- */

const MAX_CODE = 60_000;

practiceRouter.post('/tools/analyze', requireAuth, requireCsrf, userRateLimit({ name: 'analyze', limit: 20, windowMs: 60_000 }), async (req, res, next) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!code.trim()) {
      throw badRequest('code_required', 'Paste some code to analyse.', 'വിശകലനം ചെയ്യാൻ കോഡ് ഒട്ടിക്കുക.');
    }
    if (code.length > MAX_CODE) {
      throw badRequest(
        'code_too_large',
        `Code is too large (max ${MAX_CODE.toLocaleString()} characters).`,
        `കോഡ് വളരെ വലുതാണ് (പരമാവധി ${MAX_CODE.toLocaleString()} അക്ഷരങ്ങൾ).`,
      );
    }
    const requested = oneOf(req.body?.language, ['auto', 'python', 'javascript', 'html', 'sql', 'php', 'bash'] as const, 'auto');
    const language = requested === 'auto' ? detectLanguage(code) : requested;
    const filename = str(req.body?.filename, 120);
    const result = analyzeCode(code, language, filename);
    const id = uid();
    await run(
      `INSERT INTO code_reviews (id, user_id, filename, language, code_excerpt, findings, highest_severity, finding_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.user!.id,
        filename,
        result.language,
        code.slice(0, 800),
        safeJsonStringify(result.findings),
        result.highestSeverity,
        result.findings.length,
        nowIso(),
      ],
    );
    res.json({ id, ...result });
  } catch (error) {
    next(error);
  }
});

practiceRouter.get('/tools/reviews', requireAuth, async (req, res, next) => {
  try {
    const rows = await all<Record<string, any>>(
      `SELECT id, filename, language, highest_severity, finding_count, created_at FROM code_reviews
       WHERE user_id = ? ORDER BY created_at DESC LIMIT 25`,
      [req.user!.id],
    );
    res.json({
      reviews: rows.map((r) => ({
        id: String(r.id),
        filename: String(r.filename ?? ''),
        language: String(r.language),
        highestSeverity: String(r.highest_severity),
        findingCount: Number(r.finding_count ?? 0),
        createdAt: String(r.created_at),
      })),
    });
  } catch (error) {
    next(error);
  }
});

practiceRouter.get('/tools/reviews/:id', requireAuth, async (req, res, next) => {
  try {
    const row = await one<Record<string, any>>(`SELECT * FROM code_reviews WHERE id = ? AND user_id = ?`, [String(req.params.id), req.user!.id]);
    if (!row) {
      throw new HttpError(404, 'review_not_found', 'Review not found.', 'റിവ്യൂ കണ്ടെത്തിയില്ല.');
    }
    res.json({
      review: {
        id: String(row.id),
        filename: String(row.filename ?? ''),
        language: String(row.language),
        highestSeverity: String(row.highest_severity),
        findingCount: Number(row.finding_count ?? 0),
        createdAt: String(row.created_at),
        findings: parseJson(row.findings, []),
        codeExcerpt: String(row.code_excerpt ?? ''),
      },
    });
  } catch (error) {
    next(error);
  }
});
