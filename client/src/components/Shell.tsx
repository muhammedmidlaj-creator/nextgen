import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { LANGUAGE_LABELS, useI18n, type LangMode } from '../lib/i18n';
import { Button, LoadingBlock, Logo, Spinner, cn } from './ui';

/* ---------------------------------- icons --------------------------------- */

const ICONS: Record<string, string> = {
  dashboard: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  chat: 'M21 12a8 8 0 0 1-8 8H8l-5 3 1.6-5.2A8 8 0 1 1 21 12Z',
  terminal: 'M4 5h16v14H4zM7.5 9.5l2.5 2.5-2.5 2.5M12.5 15h4',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 4-9 5-9-5',
  network: 'M18 8a2.6 2.6 0 1 0 0-5.2A2.6 2.6 0 0 0 18 8ZM6 14.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2ZM18 21.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2ZM8.4 11.2l7.2-4.3M8.4 12.8l7.2 4.3',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9Z',
  shield: 'M12 3 20 6v6c0 5-3.4 8.3-8 9.9C7.4 20.3 4 17 4 12V6l8-3Zm-2.5 8.5 2 2 3.5-4',
  wrench: 'm14.7 6.3a4 4 0 1 0 5 5L21 21H3l9.4-9.4-3-3',
  code: 'm9 8-5 4 5 4M15 8l5 4-5 4',
  flask: 'M9 3h6M10 3v6l-5 8a2 2 0 0 0 1.7 3h10.6A2 2 0 0 0 19 17l-5-8V3',
  flag: 'M5 21V4h9l-1 3h6l-2 4 2 4h-6l-1-3H5',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5ZM20 18v3H6.5',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.5V12l3.5 2',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5a7.5 7.5 0 0 1 15 0',
  gear: 'M12 15.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8ZM19.4 14.6a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 2.6 14.6a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9.5 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9 2 2 0 1 1 0 4Z',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M15 4v6M8 14v6',
  spark: 'M12 3v4M12 17v4M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M17.7 6.3l1.4-1.4M4.9 19.1l1.4-1.4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h9',
  menu: 'M4 7h16M4 12h16M4 17h16',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
};

export function Icon({ name, size = 18, className }: { name: keyof typeof ICONS | string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICONS[name] ?? ICONS.spark} />
    </svg>
  );
}

/* ----------------------------------- nav ---------------------------------- */

interface NavItem {
  to: string;
  icon: string;
  en: string;
  ml: string;
  end?: boolean;
  adminOnly?: boolean;
}

interface NavGroup {
  titleEn: string;
  titleMl: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    titleEn: 'Overview',
    titleMl: 'അവലോകനം',
    items: [
      { to: '/app', icon: 'dashboard', en: 'Dashboard', ml: 'ഡാഷ്ബോർഡ്', end: true },
      { to: '/app/chat', icon: 'chat', en: 'AI Assistant', ml: 'AI അസിസ്റ്റന്റ്' },
    ],
  },
  {
    titleEn: 'Assistants',
    titleMl: 'അസിസ്റ്റന്റുകൾ',
    items: [
      { to: '/app/termux', icon: 'terminal', en: 'Termux Assistant', ml: 'Termux അസിസ്റ്റന്റ്' },
      { to: '/app/linux', icon: 'layers', en: 'Linux Assistant', ml: 'Linux അസിസ്റ്റന്റ്' },
      { to: '/app/networking', icon: 'network', en: 'Networking', ml: 'നെറ്റ്‌വർക്കിംഗ്' },
      { to: '/app/web-security', icon: 'globe', en: 'Web Security', ml: 'വെബ് സുരക്ഷ' },
      { to: '/app/hacking', icon: 'shield', en: 'Ethical Hacking', ml: 'എത്തിക്കൽ ഹാക്കിംഗ്' },
    ],
  },
  {
    titleEn: 'Practice',
    titleMl: 'പ്രാക്ടീസ്',
    items: [
      { to: '/app/toolkit', icon: 'wrench', en: 'Security Toolkit', ml: 'സെക്യൂരിറ്റി ടൂൾകിറ്റ്' },
      { to: '/app/analyzer', icon: 'code', en: 'Code Analyzer', ml: 'കോഡ് അനലൈസർ' },
      { to: '/app/coding-lab', icon: 'spark', en: 'Python & Coding Lab', ml: 'Python & കോഡിംഗ് ലാബ്' },
      { to: '/app/ctf', icon: 'flag', en: 'CTF Practice', ml: 'CTF പ്രാക്ടീസ്' },
      { to: '/app/labs', icon: 'flask', en: 'Interactive Labs', ml: 'ഇന്ററാക്ടീവ് ലാബുകൾ' },
    ],
  },
  {
    titleEn: 'Learning',
    titleMl: 'പഠനം',
    items: [
      { to: '/app/learn', icon: 'book', en: 'Learning Center', ml: 'ലേണിംഗ് സെന്റർ' },
      { to: '/app/history', icon: 'clock', en: 'Chat History', ml: 'ചാറ്റ് ചരിത്രം' },
    ],
  },
  {
    titleEn: 'Account',
    titleMl: 'അക്കൗണ്ട്',
    items: [
      { to: '/app/profile', icon: 'user', en: 'Profile', ml: 'പ്രൊഫൈൽ' },
      { to: '/app/settings', icon: 'gear', en: 'Settings', ml: 'സെറ്റിംഗ്സ്' },
      { to: '/app/admin', icon: 'sliders', en: 'Admin & Owner', ml: 'അഡ്മിൻ & ഓണർ', adminOnly: true },
    ],
  },
];

/* --------------------------------- topbar --------------------------------- */

function LanguageSwitch() {
  const { mode, setMode } = useI18n();
  const options: LangMode[] = ['ml', 'en', 'both'];
  return (
    <div className="flex items-center rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-0.5" role="group" aria-label="Language">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => setMode(option)}
          aria-pressed={mode === option}
          className={cn(
            'rounded-md px-2 py-1 text-[0.72rem] font-semibold transition-colors',
            mode === option ? 'bg-[var(--accent)]/18 text-[var(--accent)]' : 'text-[var(--muted)] hover:text-[var(--ink)]',
          )}
          title={LANGUAGE_LABELS[option]}
        >
          {option === 'ml' ? 'ML' : option === 'en' ? 'EN' : 'ML+EN'}
        </button>
      ))}
    </div>
  );
}

interface Health {
  status?: string;
  ai?: { provider?: string; model?: string; configured?: boolean; demo?: boolean };
}

function AiStatusPill() {
  const { t } = useI18n();
  const [health, setHealth] = useState<Health | null>(null);

  useEffect(() => {
    let active = true;
    api<Health>('/health')
      .then((result) => {
        if (active) setHealth(result);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!health) return null;
  const demo = Boolean(health.ai?.demo || !health.ai?.configured);
  return (
    <Link
      to="/app/settings"
      className="hidden items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1 text-[0.7rem] font-medium text-[var(--muted)] transition-colors hover:text-[var(--ink)] sm:flex"
      title={demo ? t('AI provider not configured — demo mode active', 'AI പ്രൊവൈഡർ ക്രമീകരിച്ചിട്ടില്ല — ഡെമോ മോഡ്') : t('AI provider connected', 'AI പ്രൊവൈഡർ ബന്ധിപ്പിച്ചു')}
    >
      <span className={cn('pulse-dot', demo && 'pulse-dot-warn')} style={{ color: demo ? 'var(--warn)' : 'var(--ok)' }} />
      <span className="max-w-[9rem] truncate">{demo ? t('Demo mode', 'ഡെമോ മോഡ്') : health.ai?.model || 'AI online'}</span>
    </Link>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  if (!user) return null;
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface-2)] py-1 pl-1 pr-2.5 text-sm transition-colors hover:border-[var(--line-strong)]"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--accent)]/18 text-[0.7rem] font-bold text-[var(--accent)]">{initials || 'MJ'}</span>
        <span className="hidden max-w-[8rem] truncate font-medium text-[var(--ink)] sm:block">{user.name}</span>
      </button>
      {open ? (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="card absolute right-0 z-50 mt-2 w-60 p-2" role="menu">
            <div className="border-b border-[var(--line)] px-2 pb-2">
              <p className="truncate text-sm font-semibold text-[var(--ink)]">{user.name}</p>
              <p className="truncate text-xs text-[var(--muted)]">{user.email}</p>
              <span className="badge badge-accent mt-1.5 capitalize">{user.role}</span>
            </div>
            <div className="mt-1 flex flex-col">
              <Link to="/app/profile" className="nav-link" onClick={() => setOpen(false)}>
                <Icon name="user" size={15} /> {t('Profile', 'പ്രൊഫൈൽ')}
              </Link>
              <Link to="/app/settings" className="nav-link" onClick={() => setOpen(false)}>
                <Icon name="gear" size={15} /> {t('Settings', 'സെറ്റിംഗ്സ്')}
              </Link>
              <button
                type="button"
                className="nav-link text-left"
                onClick={async () => {
                  setOpen(false);
                  await logout();
                  navigate('/login');
                }}
              >
                <Icon name="logout" size={15} /> {t('Sign out', 'സൈൻ ഔട്ട്')}
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

/* --------------------------------- shell ---------------------------------- */

export function AppShell() {
  const { user, isAdmin, logout } = useAuth();
  const { t, pick } = useI18n();
  const { settings, setTheme } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setDrawer(false);
  }, [location.pathname]);

  const groups = useMemo(
    () =>
      NAV.map((group) => ({
        ...group,
        items: group.items.filter((item) => !item.adminOnly || isAdmin),
      })).filter((group) => group.items.length > 0),
    [isAdmin],
  );

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center border-b border-[var(--line)] px-4">
        <Link to="/app" aria-label="MJ CYBER AI dashboard">
          <Logo withWordmark />
        </Link>
      </div>
      <nav className="scroll-thin flex-1 overflow-y-auto px-2 py-3" aria-label="Main navigation">
        {groups.map((group) => (
          <div key={group.titleEn}>
            <p className="nav-section">{pick(group.titleEn, group.titleMl)}</p>
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cn('nav-link', isActive && 'nav-link-active')}
                title={`${item.en} · ${item.ml}`}
              >
                <Icon name={item.icon} size={17} />
                <span className="truncate">{pick(item.en, item.ml)}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-[var(--line)] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[0.65rem] uppercase tracking-[0.14em] text-[var(--muted)]">MJ CYBER AI</span>
          <span className="text-[0.65rem] text-[var(--muted)]">v1.0</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-[var(--line)] bg-[var(--surface)]/80 backdrop-blur lg:block">{sidebar}</aside>

      {drawer ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-[280px] border-r border-[var(--line)] bg-[var(--surface)]">{sidebar}</div>
        </div>
      ) : null}

      <div className="lg:pl-[264px]">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-[var(--line)] bg-[var(--bg)]/85 px-3 backdrop-blur sm:px-5">
          <button type="button" className="btn btn-ghost btn-sm lg:hidden" onClick={() => setDrawer(true)} aria-label="Open navigation">
            <Icon name="menu" size={20} />
          </button>
          <div className="lg:hidden">
            <Logo size={26} />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <AiStatusPill />
            <LanguageSwitch />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setTheme(settings.theme === 'dark' ? 'light' : 'dark')}
              aria-label={t('Toggle theme', 'തീം മാറ്റുക')}
              title={t('Toggle theme', 'തീം മാറ്റുക')}
            >
              <Icon name={settings.theme === 'dark' ? 'sun' : 'moon'} size={17} />
            </button>
            <UserMenu />
            {user ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm hidden sm:inline-flex"
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
                aria-label={t('Sign out', 'സൈൻ ഔട്ട്')}
              >
                <Icon name="logout" size={17} />
              </button>
            ) : null}
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-3 py-5 sm:px-5 lg:px-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !user) navigate(`/login?next=${encodeURIComponent(location.pathname)}`, { replace: true });
  }, [loading, user, navigate, location.pathname]);

  if (loading) {
    return (
      <div className="mx-auto max-w-md p-10">
        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <Spinner /> {t('Loading your workspace…', 'നിങ്ങളുടെ വർക്ക്‌സ്പേസ് ലോഡ് ചെയ്യുന്നു…')}
        </div>
        <div className="mt-4">
          <LoadingBlock rows={3} />
        </div>
      </div>
    );
  }
  if (!user) return null;
  return <>{children}</>;
}

export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-bold text-[var(--ink)] sm:text-2xl">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export { Button };
