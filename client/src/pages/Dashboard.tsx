import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorText, formatDateShort } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { Icon, PageHeader } from '../components/Shell';
import { Badge, Button, Card, EmptyState, ErrorNote, LoadingBlock, Progress, StatCard } from '../components/ui';

interface DashboardCourse {
  courseId?: string;
  slug: string;
  titleEn: string;
  titleMl: string;
  level: string;
  icon?: string;
  lessonsTotal: number;
  lessonsDone: number;
  percent?: number;
  certificate?: boolean;
}

interface DashboardData {
  stats: {
    lessonsDone?: number;
    ctfSolved?: number;
    ctfPoints?: number;
    labsCompleted?: number;
    certificates?: number;
    codeReviews?: number;
    coursesStarted?: number;
    coursesTotal?: number;
    quizAverage?: number;
    conversations?: number;
  };
  courses?: DashboardCourse[];
  recentConversations?: Array<{ id: string; title: string; updatedAt: string; messageCount?: number }>;
  recentAttempts?: Array<{ id?: string; courseTitleEn?: string; courseTitleMl?: string; score: number; total: number; passed: boolean; createdAt: string }>;
  activity?: Array<{ day?: string; lessons?: number; messages?: number }>;
}

export function Dashboard() {
  const { user } = useAuth();
  const { t, pick, mode } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api<DashboardData>('/dashboard')
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(errorText(err, mode));
      });
    return () => {
      active = false;
    };
  }, [mode]);

  const stats = data?.stats ?? {};
  const courses = (data?.courses ?? []).slice(0, 4);

  return (
    <div className="fade-in">
      <PageHeader
        title={`${t('Welcome back', 'സ്വാഗതം')}, ${user?.name?.split(' ')[0] ?? ''}`}
        subtitle={t(
          'Your cybersecurity learning command center — continue a course, ask the AI assistant, or practice in a safe lab.',
          'നിങ്ങളുടെ സൈബർ സുരക്ഷാ പഠന കമാൻഡ് സെന്റർ — കോഴ്‌സ് തുടരുക, AI അസിസ്റ്റന്റിനോട് ചോദിക്കുക, സുരക്ഷിത ലാബിൽ പ്രാക്ടീസ് ചെയ്യുക.',
        )}
        action={
          <Link to="/app/chat" className="btn btn-primary">
            <Icon name="chat" size={16} /> {t('Ask the AI Assistant', 'AI അസിസ്റ്റന്റിനോട് ചോദിക്കുക')}
          </Link>
        }
      />

      {error ? (
        <div className="mb-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      {!data && !error ? (
        <LoadingBlock rows={4} label={t('Loading your progress…', 'നിങ്ങളുടെ പുരോഗതി ലോഡ് ചെയ്യുന്നു…')} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t('Lessons completed', 'പൂർത്തിയാക്കിയ പാഠങ്ങൾ')}
              value={stats.lessonsDone ?? 0}
              hint={t('across all courses', 'എല്ലാ കോഴ്‌സുകളിലും')}
              icon={<Icon name="book" size={18} />}
            />
            <StatCard
              label={t('CTF points', 'CTF പോയിന്റുകൾ')}
              value={stats.ctfPoints ?? 0}
              hint={`${stats.ctfSolved ?? 0} ${t('challenges solved', 'ചലഞ്ചുകൾ പരിഹരിച്ചു')}`}
              icon={<Icon name="flag" size={18} />}
            />
            <StatCard
              label={t('Labs completed', 'പൂർത്തിയാക്കിയ ലാബുകൾ')}
              value={stats.labsCompleted ?? 0}
              hint={t('interactive simulations', 'ഇന്ററാക്ടീവ് സിമുലേഷനുകൾ')}
              icon={<Icon name="flask" size={18} />}
            />
            <StatCard
              label={t('Certificates', 'സർട്ടിഫിക്കറ്റുകൾ')}
              value={stats.certificates ?? 0}
              hint={`${t('Quiz average', 'ക്വിസ് ശരാശരി')}: ${stats.quizAverage ?? 0}%`}
              icon={<Icon name="shield" size={18} />}
            />
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--ink)]">{t('Continue learning', 'പഠനം തുടരുക')}</h2>
                <Link to="/app/learn" className="btn btn-ghost btn-sm">
                  {t('All courses', 'എല്ലാ കോഴ്‌സുകളും')} →
                </Link>
              </div>
              <div className="mt-3 space-y-2.5">
                {courses.length === 0 ? (
                  <EmptyState
                    title={t('No courses started yet', 'ഇതുവരെ കോഴ്‌സുകൾ ആരംഭിച്ചിട്ടില്ല')}
                    description={t('Pick a learning path and your progress will appear here.', 'ഒരു ലേണിംഗ് പാത്ത് തിരഞ്ഞെടുക്കുക, പുരോഗതി ഇവിടെ കാണാം.')}
                    action={
                      <Link to="/app/learn" className="btn btn-primary btn-sm">
                        {t('Browse courses', 'കോഴ്‌സുകൾ കാണുക')}
                      </Link>
                    }
                  />
                ) : (
                  courses.map((course) => {
                    const total = course.lessonsTotal || 0;
                    const done = course.lessonsDone || 0;
                    return (
                      <Link
                        key={course.slug}
                        to={`/app/learn/${course.slug}`}
                        className="panel card-hover flex items-center gap-3 p-3 transition-colors hover:border-[var(--accent)]/40"
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--accent)]/12 text-[var(--accent)]">
                          <Icon name="book" size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-[var(--ink)]">{pick(course.titleEn, course.titleMl)}</p>
                            <Badge tone="cyan">{course.level}</Badge>
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <Progress value={done} max={total || 1} className="max-w-[240px]" />
                            <span className="shrink-0 text-xs text-[var(--muted)]">
                              {done}/{total}
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </Card>

            <div className="space-y-4">
              <Card>
                <h2 className="text-base font-semibold text-[var(--ink)]">{t('Quick actions', 'വേഗത്തിലുള്ള പ്രവർത്തനങ്ങൾ')}</h2>
                <div className="mt-3 grid gap-2">
                  {[
                    { to: '/app/toolkit', icon: 'wrench', en: 'Security Toolkit', ml: 'സെക്യൂരിറ്റി ടൂൾകിറ്റ്' },
                    { to: '/app/analyzer', icon: 'code', en: 'Analyze code', ml: 'കോഡ് വിശകലനം' },
                    { to: '/app/ctf', icon: 'flag', en: 'CTF challenge', ml: 'CTF ചലഞ്ച്' },
                    { to: '/app/labs', icon: 'flask', en: 'Run a lab', ml: 'ലാബ് എടുക്കുക' },
                  ].map((action) => (
                    <Link key={action.to} to={action.to} className="nav-link">
                      <Icon name={action.icon} size={16} />
                      {pick(action.en, action.ml)}
                    </Link>
                  ))}
                </div>
              </Card>

              <Card>
                <h2 className="text-base font-semibold text-[var(--ink)]">{t('Recent chats', 'സമീപകാല ചാറ്റുകൾ')}</h2>
                <div className="mt-2 space-y-1.5">
                  {(data?.recentConversations ?? []).length === 0 ? (
                    <p className="text-sm text-[var(--muted)]">{t('No conversations yet.', 'സംഭാഷണങ്ങൾ ഒന്നുമില്ല.')}</p>
                  ) : (
                    (data?.recentConversations ?? []).slice(0, 4).map((conversation) => (
                      <Link key={conversation.id} to={`/app/chat/${conversation.id}`} className="block rounded-lg px-2 py-1.5 text-sm text-[var(--ink-soft)] transition-colors hover:bg-[var(--surface-2)]">
                        <span className="line-clamp-1">{conversation.title}</span>
                        <span className="text-[0.7rem] text-[var(--muted)]">{formatDateShort(conversation.updatedAt, mode === 'ml' ? 'ml' : 'en')}</span>
                      </Link>
                    ))
                  )}
                </div>
              </Card>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <h2 className="text-base font-semibold text-[var(--ink)]">{t('Recent quiz attempts', 'സമീപകാല ക്വിസ് ശ്രമങ്ങൾ')}</h2>
              <div className="mt-3 space-y-2">
                {(data?.recentAttempts ?? []).length === 0 ? (
                  <p className="text-sm text-[var(--muted)]">{t('No quiz attempts yet — finish a course module and try the quiz.', 'ഇതുവരെ ക്വിസ് ശ്രമങ്ങളില്ല — ഒരു മൊഡ്യൂൾ പൂർത്തിയാക്കി ക്വിസ് ചെയ്യുക.')}</p>
                ) : (
                  (data?.recentAttempts ?? []).slice(0, 5).map((attempt, index) => (
                    <div key={attempt.id ?? index} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-[var(--ink)]">{pick(attempt.courseTitleEn ?? '', attempt.courseTitleMl ?? '')}</p>
                        <p className="text-[0.7rem] text-[var(--muted)]">{formatDateShort(attempt.createdAt, mode === 'ml' ? 'ml' : 'en')}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--ink)]">
                          {attempt.score}/{attempt.total}
                        </span>
                        <Badge tone={attempt.passed ? 'accent' : 'warn'}>{attempt.passed ? t('Passed', 'പാസ്') : t('Retry', 'വീണ്ടും')}</Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-[var(--ink)]">{t('Safety first', 'സുരക്ഷ ആദ്യം')}</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {t(
                  'MJ CYBER AI is for authorized learning and defence only. No credential theft, malware, or unauthorized scanning assistance.',
                  'MJ CYBER AI അനുവദിച്ച പഠനത്തിനും പ്രതിരോധത്തിനും മാത്രം. ക്രെഡൻഷ്യൽ മോഷണം, മാൽവെയർ, അനുമതിയില്ലാത്ത സ്കാനിംഗ് സഹായം എന്നിവ ഇല്ല.',
                )}
              </p>
              <ul className="mt-3 space-y-1.5 text-sm text-[var(--ink-soft)]">
                <li>• {t('Practice on your own systems or isolated labs.', 'സ്വന്തം സിസ്റ്റങ്ങളിലോ ഐസൊലേറ്റഡ് ലാബുകളിലോ പ്രാക്ടീസ് ചെയ്യുക.')}</li>
                <li>• {t('Never upload real passwords or secrets.', 'യഥാർത്ഥ പാസ്‌വേഡുകളോ സീക്രട്ടുകളോ അപ്‌ലോഡ് ചെയ്യരുത്.')}</li>
                <li>• {t('All local tools run in your browser.', 'എല്ലാ ലോക്കൽ ടൂളുകളും നിങ്ങളുടെ ബ്രൗസറിൽ പ്രവർത്തിക്കുന്നു.')}</li>
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to="/app/hacking" className="btn btn-outline btn-sm">
                  {t('Ethics & law', 'ധാർമ്മികതയും നിയമവും')}
                </Link>
                <Link to="/app/learn" className="btn btn-ghost btn-sm">
                  {t('Start learning', 'പഠനം തുടങ്ങുക')}
                </Link>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
