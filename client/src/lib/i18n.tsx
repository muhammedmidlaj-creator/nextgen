import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type LangMode = 'ml' | 'en' | 'both';
export type PrimaryLang = 'ml' | 'en';

const STORAGE_KEY = 'mj_lang';

interface I18nValue {
  mode: LangMode;
  setMode: (mode: LangMode) => void;
  /** Short label helper: returns one language or both joined for `both` mode. */
  t: (en: string, ml: string) => string;
  /** Returns the value in the primary language only (used for long content). */
  pick: <T>(en: T, ml: T) => T;
  /** The secondary language, or null when only one language is shown. */
  other: <T>(en: T, ml: T) => T | null;
  primary: PrimaryLang;
  locale: string;
  /** AI language parameter sent to the backend. */
  aiLanguage: LangMode;
}

const I18nContext = createContext<I18nValue | null>(null);

function readStoredMode(): LangMode {
  if (typeof window === 'undefined') return 'both';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === 'ml' || stored === 'en' || stored === 'both' ? stored : 'both';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<LangMode>(readStoredMode);

  const setMode = useCallback((next: LangMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* storage may be blocked */
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('lang', mode === 'en' ? 'en' : 'ml');
  }, [mode]);

  const value = useMemo<I18nValue>(() => {
    const primary: PrimaryLang = mode === 'en' ? 'en' : 'ml';
    return {
      mode,
      setMode,
      primary,
      locale: primary === 'ml' ? 'ml' : 'en',
      aiLanguage: mode,
      t: (en, ml) => (mode === 'en' ? en : mode === 'ml' ? ml : `${ml} · ${en}`),
      pick: (en, ml) => (primary === 'en' ? en : ml),
      other: (en, ml) => (mode === 'both' ? (primary === 'en' ? ml : en) : null),
    };
  }, [mode, setMode]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}

/** Renders content in the primary language, plus the other language when "Both" is selected. */
export function Bilingual({
  en,
  ml,
  className,
  secondaryClassName,
  as: Tag = 'span',
}: {
  en: ReactNode;
  ml: ReactNode;
  className?: string;
  secondaryClassName?: string;
  as?: 'span' | 'p' | 'div' | 'h1' | 'h2' | 'h3';
}) {
  const { pick, other } = useI18n();
  const primaryText = pick(en, ml);
  const secondaryText = other(en, ml);
  return (
    <Tag className={className}>
      {primaryText}
      {secondaryText ? (
        <>
          {' '}
          <span className={secondaryClassName ?? 'text-[0.92em] font-normal opacity-70'}>{secondaryText}</span>
        </>
      ) : null}
    </Tag>
  );
}

export const LANGUAGE_LABELS: Record<LangMode, string> = {
  ml: 'മലയാളം',
  en: 'English',
  both: 'മലയാളം + English',
};
