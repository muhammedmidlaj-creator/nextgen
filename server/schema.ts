import { all, run } from './db';

export interface Migration {
  id: string;
  statements: string[];
}

const ID = 'TEXT PRIMARY KEY';
const TS = 'TEXT NOT NULL';

export const MIGRATIONS: Migration[] = [
  {
    id: '001_core_identity',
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
      `CREATE INDEX IF NOT EXISTS idx_memory_user ON user_memory (user_id)`,
    ],
  },
  {
    id: '002_conversations',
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
      `CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages (conversation_id, created_at)`,
    ],
  },
  {
    id: '003_learning',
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
      `CREATE INDEX IF NOT EXISTS idx_attempts_user ON quiz_attempts (user_id, course_id)`,
    ],
  },
  {
    id: '004_practice',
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
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_lab_user ON lab_sessions (user_id, lab_key)`,
    ],
  },
  {
    id: '005_reviews_and_admin',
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
      `CREATE INDEX IF NOT EXISTS idx_usage_user ON api_usage (user_id, created_at)`,
    ],
  },
];

export async function migrate(): Promise<string[]> {
  await run(
    `CREATE TABLE IF NOT EXISTS _migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)`,
  );
  const applied: string[] = [];
  const done = await all<{ id: string }>(`SELECT id FROM _migrations`);
  const doneIds = new Set(done.map((r) => r.id));
  for (const migration of MIGRATIONS) {
    if (doneIds.has(migration.id)) continue;
    for (const statement of migration.statements) {
      await run(statement);
    }
    await run(`INSERT INTO _migrations (id, applied_at) VALUES (?, ?)`, [
      migration.id,
      new Date().toISOString(),
    ]);
    applied.push(migration.id);
  }
  return applied;
}
