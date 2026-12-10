import { Router } from 'express';
import { requireAuth, requireCsrf } from '../auth';
import { all, one, run, scalar } from '../db';
import { LABS, findLab } from '../content/labs';
import { COMMANDS, TROUBLESHOOTING } from '../content/commands';
import { audit, clientIp } from '../security';
import { HttpError, badRequest, nowIso, oneOf, parseJson, randomToken, str, toInt, uid } from '../util';

export const learningRouter = Router();

interface CourseRow {
  id: string;
  slug: string;
  level: string;
  title_en: string;
  title_ml: string;
  summary_en: string;
  summary_ml: string;
  icon: string;
  order_index: number;
}

interface LessonRow {
  id: string;
  course_id: string;
  module_id: string;
  slug: string;
  title_en: string;
  title_ml: string;
  content_en: string;
  content_ml: string;
  objectives_en: string;
  objectives_ml: string;
  exercise_en: string;
  exercise_ml: string;
  revision_en: string;
  revision_ml: string;
  minutes: number;
  order_index: number;
}

async function courseProgress(userId: string, courseId: string) {
  const total = await scalar(`SELECT COUNT(*) AS c FROM lessons WHERE course_id = ? AND published = 1`, [courseId]);
  const done = await scalar(
    `SELECT COUNT(*) AS c FROM learning_progress WHERE user_id = ? AND course_id = ? AND status = 'completed'`,
    [userId, courseId],
  );
  const best = await one<{ score: number; passed: number }>(
    `SELECT MAX(score) AS score, MAX(passed) AS passed FROM quiz_attempts WHERE user_id = ? AND course_id = ?`,
    [userId, courseId],
  );
  return {
    lessonsTotal: total,
    lessonsDone: done,
    percent: total > 0 ? Math.round((done / total) * 100) : 0,
    bestScore: best?.score === null || best?.score === undefined ? null : Number(best.score),
    quizPassed: Number(best?.passed ?? 0) === 1,
  };
}

learningRouter.get('/courses', requireAuth, async (req, res, next) => {
  try {
    const courses = await all<CourseRow>(
      `SELECT id, slug, level, title_en, title_ml, summary_en, summary_ml, icon, order_index
       FROM courses WHERE published = 1 ORDER BY order_index ASC`,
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
        progress: await courseProgress(req.user!.id, course.id),
      });
    }
    res.json({ courses: enriched });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/courses/:slug', requireAuth, async (req, res, next) => {
  try {
    const course = await one<CourseRow>(`SELECT * FROM courses WHERE slug = ? AND published = 1`, [String(req.params.slug)]);
    if (!course) {
      throw new HttpError(404, 'course_not_found', 'Course not found.', 'കോഴ്‌സ് കണ്ടെത്തിയില്ല.');
    }
    const modules = await all<Record<string, any>>(
      `SELECT id, title_en, title_ml, summary_en, summary_ml, order_index FROM modules WHERE course_id = ? ORDER BY order_index ASC`,
      [course.id],
    );
    const lessons = await all<LessonRow>(
      `SELECT * FROM lessons WHERE course_id = ? AND published = 1 ORDER BY order_index ASC`,
      [course.id],
    );
    const progressRows = await all<{ lesson_id: string; status: string }>(
      `SELECT lesson_id, status FROM learning_progress WHERE user_id = ? AND course_id = ?`,
      [req.user!.id, course.id],
    );
    const doneSet = new Set(progressRows.filter((p) => p.status === 'completed').map((p) => p.lesson_id));
    const quiz = await one<Record<string, any>>(
      `SELECT id, title_en, title_ml, pass_score FROM quizzes WHERE course_id = ? AND kind = 'final' LIMIT 1`,
      [course.id],
    );
    const questionCount = quiz ? await scalar(`SELECT COUNT(*) AS c FROM questions WHERE quiz_id = ?`, [quiz.id]) : 0;
    const certificate = await one<Record<string, any>>(
      `SELECT id, code, score, issued_at FROM certificates WHERE user_id = ? AND course_id = ? LIMIT 1`,
      [req.user!.id, course.id],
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
        icon: course.icon,
      },
      progress: await courseProgress(req.user!.id, course.id),
      modules: modules.map((m) => ({
        id: String(m.id),
        titleEn: String(m.title_en),
        titleMl: String(m.title_ml),
        summaryEn: str(m.summary_en, 400),
        summaryMl: str(m.summary_ml, 400),
        lessons: lessons
          .filter((l) => l.module_id === m.id)
          .map((l) => ({
            id: l.id,
            slug: l.slug,
            titleEn: l.title_en,
            titleMl: l.title_ml,
            minutes: Number(l.minutes),
            completed: doneSet.has(l.id),
          })),
      })),
      quiz: quiz
        ? {
            id: String(quiz.id),
            titleEn: String(quiz.title_en),
            titleMl: String(quiz.title_ml),
            passScore: Number(quiz.pass_score),
            questions: questionCount,
          }
        : null,
      certificate: certificate
        ? { id: String(certificate.id), code: String(certificate.code), score: Number(certificate.score), issuedAt: String(certificate.issued_at) }
        : null,
    });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/lessons/:id', requireAuth, async (req, res, next) => {
  try {
    const lesson = await one<LessonRow>(`SELECT * FROM lessons WHERE id = ? AND published = 1`, [String(req.params.id)]);
    if (!lesson) {
      throw new HttpError(404, 'lesson_not_found', 'Lesson not found.', 'പാഠം കണ്ടെത്തിയില്ല.');
    }
    const progress = await one<{ status: string; completed_at: string | null }>(
      `SELECT status, completed_at FROM learning_progress WHERE user_id = ? AND lesson_id = ?`,
      [req.user!.id, lesson.id],
    );
    const siblings = await all<{ id: string; title_en: string; title_ml: string; order_index: number }>(
      `SELECT id, title_en, title_ml, order_index FROM lessons WHERE course_id = ? AND published = 1 ORDER BY order_index ASC`,
      [lesson.course_id],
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
        minutes: Number(lesson.minutes),
      },
      completed: progress?.status === 'completed',
      completedAt: progress?.completed_at ?? null,
      previous: index > 0 ? { id: siblings[index - 1].id, titleEn: siblings[index - 1].title_en, titleMl: siblings[index - 1].title_ml } : null,
      next:
        index >= 0 && index < siblings.length - 1
          ? { id: siblings[index + 1].id, titleEn: siblings[index + 1].title_en, titleMl: siblings[index + 1].title_ml }
          : null,
    });
  } catch (error) {
    next(error);
  }
});

learningRouter.post('/lessons/:id/complete', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const lesson = await one<LessonRow>(`SELECT * FROM lessons WHERE id = ?`, [String(req.params.id)]);
    if (!lesson) {
      throw new HttpError(404, 'lesson_not_found', 'Lesson not found.', 'പാഠം കണ്ടെത്തിയില്ല.');
    }
    const completed = req.body?.completed !== false;
    const now = nowIso();
    const existing = await one<{ id: string }>(
      `SELECT id FROM learning_progress WHERE user_id = ? AND lesson_id = ?`,
      [req.user!.id, lesson.id],
    );
    if (existing) {
      await run(`UPDATE learning_progress SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?`, [
        completed ? 'completed' : 'in_progress',
        completed ? now : null,
        now,
        existing.id,
      ]);
    } else {
      await run(
        `INSERT INTO learning_progress (id, user_id, course_id, lesson_id, status, completed_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [uid(), req.user!.id, lesson.course_id, lesson.id, completed ? 'completed' : 'in_progress', completed ? now : null, now],
      );
    }
    res.json({ ok: true, progress: await courseProgress(req.user!.id, lesson.course_id) });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/progress', requireAuth, async (req, res, next) => {
  try {
    const courses = await all<CourseRow>(
      `SELECT id, slug, level, title_en, title_ml, summary_en, summary_ml, icon, order_index FROM courses WHERE published = 1 ORDER BY order_index ASC`,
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
        ...(await courseProgress(req.user!.id, course.id)),
      });
    }
    const certificates = await all<Record<string, any>>(
      `SELECT c.id, c.code, c.score, c.issued_at, co.title_en, co.title_ml, co.slug
       FROM certificates c JOIN courses co ON co.id = c.course_id
       WHERE c.user_id = ? ORDER BY c.issued_at DESC`,
      [req.user!.id],
    );
    const attempts = await all<Record<string, any>>(
      `SELECT a.id, a.score, a.total, a.passed, a.created_at, q.title_en, q.title_ml
       FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id
       WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT 20`,
      [req.user!.id],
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
        courseSlug: String(c.slug),
      })),
      attempts: attempts.map((a) => ({
        id: String(a.id),
        score: Number(a.score),
        total: Number(a.total),
        passed: Number(a.passed) === 1,
        createdAt: String(a.created_at),
        quizTitleEn: String(a.title_en),
        quizTitleMl: String(a.title_ml),
      })),
    });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/courses/:slug/quiz', requireAuth, async (req, res, next) => {
  try {
    const course = await one<CourseRow>(`SELECT * FROM courses WHERE slug = ? AND published = 1`, [String(req.params.slug)]);
    if (!course) {
      throw new HttpError(404, 'course_not_found', 'Course not found.', 'കോഴ്‌സ് കണ്ടെത്തിയില്ല.');
    }
    const quiz = await one<Record<string, any>>(
      `SELECT id, title_en, title_ml, pass_score FROM quizzes WHERE course_id = ? AND kind = 'final' LIMIT 1`,
      [course.id],
    );
    if (!quiz) {
      throw new HttpError(404, 'quiz_not_found', 'This course has no final assessment yet.', 'ഈ കോഴ്‌സിന് ഇതുവരെ അന്തിമ പരീക്ഷയില്ല.');
    }
    const questions = await all<Record<string, any>>(
      `SELECT id, prompt_en, prompt_ml, options_en, options_ml, order_index FROM questions WHERE quiz_id = ? ORDER BY order_index ASC`,
      [quiz.id],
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
          optionsEn: parseJson<string[]>(q.options_en, []),
          optionsMl: parseJson<string[]>(q.options_ml, []),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
});

learningRouter.post('/quiz/:id/submit', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const quiz = await one<Record<string, any>>(`SELECT * FROM quizzes WHERE id = ?`, [String(req.params.id)]);
    if (!quiz) {
      throw new HttpError(404, 'quiz_not_found', 'Quiz not found.', 'ക്വിസ് കണ്ടെത്തിയില്ല.');
    }
    const questions = await all<Record<string, any>>(
      `SELECT id, prompt_en, prompt_ml, options_en, options_ml, correct_index, explanation_en, explanation_ml
       FROM questions WHERE quiz_id = ? ORDER BY order_index ASC`,
      [quiz.id],
    );
    const answersRaw = Array.isArray(req.body?.answers) ? req.body.answers : [];
    if (answersRaw.length !== questions.length) {
      throw badRequest(
        'answers_required',
        'Answer every question before submitting.',
        'സമർപ്പിക്കുന്നതിന് മുമ്പ് എല്ലാ ചോദ്യങ്ങൾക്കും ഉത്തരം നൽകുക.',
      );
    }
    const answers = answersRaw.map((value: unknown) => toInt(value, -1, -1, 10));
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
        explanationEn: String(q.explanation_en ?? ''),
        explanationMl: String(q.explanation_ml ?? ''),
      };
    });
    const total = questions.length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = score >= Number(quiz.pass_score);
    const now = nowIso();
    await run(
      `INSERT INTO quiz_attempts (id, quiz_id, user_id, course_id, score, total, passed, answers, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [uid(), quiz.id, req.user!.id, quiz.course_id, score, total, passed ? 1 : 0, JSON.stringify(answers), now],
    );

    let certificate: Record<string, unknown> | null = null;
    const courseId = String(quiz.course_id ?? '');
    if (passed && courseId) {
      const progress = await courseProgress(req.user!.id, courseId);
      if (progress.lessonsDone >= progress.lessonsTotal && progress.lessonsTotal > 0) {
        const existing = await one<Record<string, any>>(
          `SELECT id, code, score, issued_at FROM certificates WHERE user_id = ? AND course_id = ?`,
          [req.user!.id, courseId],
        );
        if (existing) {
          if (score > Number(existing.score)) {
            await run(`UPDATE certificates SET score = ? WHERE id = ?`, [score, existing.id]);
          }
          certificate = {
            id: String(existing.id),
            code: String(existing.code),
            score: Math.max(score, Number(existing.score)),
            issuedAt: String(existing.issued_at),
          };
        } else {
          const id = uid();
          const code = `MJ-${randomToken(6).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}`;
          await run(
            `INSERT INTO certificates (id, user_id, course_id, code, score, issued_at) VALUES (?, ?, ?, ?, ?, ?)`,
            [id, req.user!.id, courseId, code, score, now],
          );
          certificate = { id, code, score, issuedAt: now };
        }
        await audit({
          actorId: req.user!.id,
          actorEmail: req.user!.email,
          action: 'learning.certificate_issued',
          targetType: 'course',
          targetId: courseId,
          meta: { score },
          ip: clientIp(req),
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
      lessonsRemaining: passed ? Math.max(0, (await courseProgress(req.user!.id, courseId)).lessonsTotal - (await courseProgress(req.user!.id, courseId)).lessonsDone) : null,
    });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/certificates/:id', requireAuth, async (req, res, next) => {
  try {
    const row = await one<Record<string, any>>(
      `SELECT c.id, c.code, c.score, c.issued_at, co.title_en, co.title_ml, co.level
       FROM certificates c JOIN courses co ON co.id = c.course_id
       WHERE c.id = ? AND c.user_id = ?`,
      [String(req.params.id), req.user!.id],
    );
    if (!row) {
      throw new HttpError(404, 'certificate_not_found', 'Certificate not found.', 'സർട്ടിഫിക്കറ്റ് കണ്ടെത്തിയില്ല.');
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
        holder: req.user!.name || req.user!.email,
      },
    });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/commands', requireAuth, (req, res) => {
  const track = str(req.query.track, 40);
  const query = str(req.query.q, 80).toLowerCase();
  const commands = COMMANDS.filter((c) => {
    if (track && c.track !== track) return false;
    if (!query) return true;
    return [c.command, c.title, c.purpose, c.category].join(' ').toLowerCase().includes(query);
  });
  const troubleshooting = TROUBLESHOOTING.filter((t) => {
    if (track && t.track !== track) return false;
    if (!query) return true;
    return [t.symptom, t.cause, t.fix].join(' ').toLowerCase().includes(query);
  });
  res.json({
    commands,
    troubleshooting,
    tracks: [...new Set(COMMANDS.map((c) => c.track))],
    categories: [...new Set(COMMANDS.map((c) => c.category))],
  });
});

learningRouter.get('/labs', requireAuth, async (req, res, next) => {
  try {
    const sessions = await all<Record<string, any>>(
      `SELECT lab_key, score, completed, updated_at FROM lab_sessions WHERE user_id = ?`,
      [req.user!.id],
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
        score: byKey.get(lab.key) ? Number(byKey.get(lab.key)!.score) : 0,
        completed: byKey.get(lab.key) ? Number(byKey.get(lab.key)!.completed) === 1 : false,
        updatedAt: byKey.get(lab.key) ? String(byKey.get(lab.key)!.updated_at) : null,
      })),
    });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/labs/:key', requireAuth, async (req, res, next) => {
  try {
    const lab = findLab(String(req.params.key));
    if (!lab) {
      throw new HttpError(404, 'lab_not_found', 'Lab not found.', 'ലാബ് കണ്ടെത്തിയില്ല.');
    }
    const session = await one<Record<string, any>>(
      `SELECT state, score, completed FROM lab_sessions WHERE user_id = ? AND lab_key = ?`,
      [req.user!.id, lab.key],
    );
    res.json({ lab, session: session ? { state: parseJson(session.state, {}), score: Number(session.score), completed: Number(session.completed) === 1 } : null });
  } catch (error) {
    next(error);
  }
});

learningRouter.post('/labs/:key/progress', requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const lab = findLab(String(req.params.key));
    if (!lab) {
      throw new HttpError(404, 'lab_not_found', 'Lab not found.', 'ലാബ് കണ്ടെത്തിയില്ല.');
    }
    const score = toInt(req.body?.score, 0, 0, 100);
    const completed = req.body?.completed === true;
    const state = JSON.stringify(req.body?.state ?? {}).slice(0, 20_000);
    const now = nowIso();
    const existing = await one<{ id: string }>(
      `SELECT id FROM lab_sessions WHERE user_id = ? AND lab_key = ?`,
      [req.user!.id, lab.key],
    );
    if (existing) {
      await run(`UPDATE lab_sessions SET state = ?, score = ?, completed = ?, updated_at = ? WHERE id = ?`, [
        state,
        score,
        completed ? 1 : 0,
        now,
        existing.id,
      ]);
    } else {
      await run(
        `INSERT INTO lab_sessions (id, user_id, lab_key, state, score, completed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [uid(), req.user!.id, lab.key, state, score, completed ? 1 : 0, now, now],
      );
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

learningRouter.get('/dashboard', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const courses = await all<CourseRow>(
      `SELECT id, slug, level, title_en, title_ml, summary_en, summary_ml, icon, order_index FROM courses WHERE published = 1 ORDER BY order_index ASC`,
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
        ...(await courseProgress(userId, course.id)),
      });
    }
    const lessonsDone = await scalar(
      `SELECT COUNT(*) AS c FROM learning_progress WHERE user_id = ? AND status = 'completed'`,
      [userId],
    );
    const ctfSolved = await scalar(
      `SELECT COUNT(*) AS c FROM ctf_submissions WHERE user_id = ? AND correct = 1`,
      [userId],
    );
    const ctfPoints = await scalar(
      `SELECT COALESCE(SUM(points), 0) AS c FROM ctf_submissions WHERE user_id = ? AND correct = 1`,
      [userId],
    );
    const labCount = await scalar(`SELECT COUNT(*) AS c FROM lab_sessions WHERE user_id = ? AND completed = 1`, [userId]);
    const conversations = await all<Record<string, any>>(
      `SELECT id, title, mode, updated_at FROM conversations WHERE user_id = ? AND archived = 0 ORDER BY updated_at DESC LIMIT 5`,
      [userId],
    );
    const certificates = await scalar(`SELECT COUNT(*) AS c FROM certificates WHERE user_id = ?`, [userId]);
    const reviews = await scalar(`SELECT COUNT(*) AS c FROM code_reviews WHERE user_id = ?`, [userId]);
    const attempts = await all<Record<string, any>>(
      `SELECT score, total, passed, created_at FROM quiz_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`,
      [userId],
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
        quizAverage:
          attempts.length > 0
            ? Math.round(attempts.reduce((sum, a) => sum + Number(a.score), 0) / attempts.length)
            : null,
      },
      courses: progress,
      recentConversations: conversations.map((c) => ({
        id: String(c.id),
        title: String(c.title),
        mode: String(c.mode),
        updatedAt: String(c.updated_at),
      })),
      recentAttempts: attempts.map((a) => ({
        score: Number(a.score),
        total: Number(a.total),
        passed: Number(a.passed) === 1,
        createdAt: String(a.created_at),
      })),
    });
  } catch (error) {
    next(error);
  }
});

export { courseProgress, oneOf };
