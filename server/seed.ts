import { AI_DAILY_LIMIT_DEFAULT, AI_MODEL_DEFAULT, AI_PROVIDER_DEFAULT, OWNER_EMAIL } from './config';
import { all, one, run, scalar } from './db';
import { CTF_CHALLENGES, ctfFlagHash } from './content/ctf';
import { CURRICULUM } from './content/curriculum';
import { nowIso, uid } from './util';

export interface SeedReport {
  courses: number;
  modules: number;
  lessons: number;
  quizzes: number;
  questions: number;
  challenges: number;
  settings: number;
  ownerPromoted: boolean;
}

const DEFAULT_SETTINGS: Array<[string, string]> = [
  ['ai_provider', AI_PROVIDER_DEFAULT],
  ['ai_model', AI_MODEL_DEFAULT],
  ['ai_daily_limit', String(AI_DAILY_LIMIT_DEFAULT)],
  ['ai_temperature', '0.6'],
  ['languages', 'ml,en'],
  ['default_language', 'both'],
  ['registration_open', '1'],
  ['email_verification_required', '0'],
  ['maintenance_mode', '0'],
  ['announcement', ''],
];

async function seedCurriculum(report: SeedReport): Promise<void> {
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
        nowIso(),
      ],
    );
    report.courses += 1;

    let lessonIndex = 0;
    for (const [moduleIndex, mod] of course.modules.entries()) {
      const moduleId = uid();
      await run(
        `INSERT INTO modules (id, course_id, title_en, title_ml, summary_en, summary_ml, order_index)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [moduleId, courseId, mod.titleEn, mod.titleMl, mod.summaryEn, mod.summaryMl, moduleIndex + 1],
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
            nowIso(),
          ],
        );
        report.lessons += 1;
      }
    }

    const quizId = uid();
    await run(
      `INSERT INTO quizzes (id, course_id, module_id, lesson_id, kind, title_en, title_ml, pass_score)
       VALUES (?, ?, NULL, NULL, 'final', ?, ?, ?)`,
      [quizId, courseId, course.quiz.titleEn, course.quiz.titleMl, course.quiz.passScore],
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
          index + 1,
        ],
      );
      report.questions += 1;
    }
  }
}

async function seedChallenges(report: SeedReport): Promise<void> {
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
        index + 1,
      ],
    );
    report.challenges += 1;
  }
}

async function seedSettings(report: SeedReport): Promise<void> {
  for (const [key, value] of DEFAULT_SETTINGS) {
    const existing = await one<{ key: string }>(`SELECT key FROM app_settings WHERE key = ?`, [key]);
    if (existing) continue;
    await run(`INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`, [key, value, nowIso()]);
    report.settings += 1;
  }
}

/** Promote the configured owner account once it exists. Never creates a hardcoded admin. */
async function promoteOwner(report: SeedReport): Promise<void> {
  if (!OWNER_EMAIL) return;
  const user = await one<{ id: string; role: string }>(`SELECT id, role FROM users WHERE email = ?`, [OWNER_EMAIL]);
  if (!user) return;
  if (user.role === 'owner') return;
  await run(`UPDATE users SET role = 'owner', updated_at = ? WHERE id = ?`, [nowIso(), user.id]);
  report.ownerPromoted = true;
}

export async function seedDatabase(): Promise<SeedReport> {
  const report: SeedReport = {
    courses: 0,
    modules: 0,
    lessons: 0,
    quizzes: 0,
    questions: 0,
    challenges: 0,
    settings: 0,
    ownerPromoted: false,
  };
  await seedCurriculum(report);
  await seedChallenges(report);
  await seedSettings(report);
  await promoteOwner(report);
  return report;
}

/** Backfills profile/settings rows for accounts created before those tables existed. */
export async function backfillUserRows(userId?: string): Promise<number> {
  const users = await all<{ id: string }>(
    `SELECT u.id FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     WHERE p.user_id IS NULL${userId ? ' AND u.id = ?' : ''}`,
    userId ? [userId] : [],
  );
  for (const user of users) {
    await run(
      `INSERT INTO profiles (user_id, bio, skill_level, goal, country, created_at, updated_at)
       VALUES (?, '', 'beginner', '', '', ?, ?)`,
      [user.id, nowIso(), nowIso()],
    );
    await run(
      `INSERT INTO user_settings (user_id, theme, language, notifications, ai_style, memory_enabled, save_history, updated_at)
       VALUES (?, 'dark', 'both', 1, 'balanced', 1, 1, ?)`,
      [user.id, nowIso()],
    );
  }
  return users.length;
}
