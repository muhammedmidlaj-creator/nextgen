import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

/* ---------------------------------- logo --------------------------------- */

export function Logo({ size = 34, withWordmark = false }: { size?: number; withWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="MJ CYBER AI logo">
        <defs>
          <linearGradient id="mjShield" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#14e0a1" />
            <stop offset="100%" stopColor="#35d6f2" />
          </linearGradient>
        </defs>
        <path
          d="M24 3.5 41.5 10v13.2c0 10.3-6.9 17.6-17.5 21.3C13.4 40.8 6.5 33.5 6.5 23.2V10L24 3.5Z"
          fill="url(#mjShield)"
          fillOpacity="0.14"
          stroke="url(#mjShield)"
          strokeWidth="2"
        />
        <path d="M17 20h4l2 8 2.5-11 2.5 11 2-8h4" fill="none" stroke="#14e0a1" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="31.5" r="1.7" fill="#35d6f2" />
        <path d="M24 12.5v3.2M24 34.6v2.6M12.8 24h3.1M32.1 24h3.1" stroke="#35d6f2" strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
      </svg>
      {withWordmark ? (
        <span className="leading-tight">
          <span className="block text-[0.95rem] font-bold tracking-[0.14em] text-[var(--ink)]">MJ CYBER AI</span>
          <span className="block text-[0.62rem] font-medium uppercase tracking-[0.2em] text-[var(--muted)]">Learn · Analyze · Secure</span>
        </span>
      ) : null}
    </span>
  );
}

/* --------------------------------- buttons -------------------------------- */

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger';

export function Button({
  variant = 'primary',
  size,
  className,
  children,
  loading,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm'; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cn('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className)}
    >
      {loading ? <Spinner size={14} /> : null}
      {children}
    </button>
  );
}

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="animate-spin" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/* ---------------------------------- layout -------------------------------- */

export function Card({ className, children, hover }: { className?: string; children: ReactNode; hover?: boolean }) {
  return <div className={cn('card p-5', hover && 'card-hover', className)}>{children}</div>;
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('panel p-4', className)}>{children}</div>;
}

export function SectionHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-[var(--ink)]">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-sm text-[var(--muted)]">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, hint, icon }: { label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">{label}</span>
        {icon ? <span className="text-[var(--accent)]">{icon}</span> : null}
      </div>
      <div className="stat-value mt-1">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-[var(--muted)]">{hint}</div> : null}
    </div>
  );
}

/* ---------------------------------- inputs -------------------------------- */

export function Field({ label, hint, error, children, htmlFor }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? <p className="mt-1 text-xs text-[var(--danger)]">{error}</p> : hint ? <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p> : null}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn('input', props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn('textarea', props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn('select', props.className)} />;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full border transition-colors',
        checked ? 'border-[var(--accent)] bg-[var(--accent)]/70' : 'border-[var(--line-strong)] bg-[var(--surface-3)]',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white transition-all',
          checked ? 'left-[1.45rem]' : 'left-0.5',
        )}
        style={{ height: 18, width: 18 }}
      />
    </button>
  );
}

/* ---------------------------------- states -------------------------------- */

export function EmptyState({ title, description, action, icon }: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--line-strong)] px-6 py-10 text-center">
      {icon ? <div className="text-[var(--accent)]">{icon}</div> : null}
      <p className="text-sm font-semibold text-[var(--ink)]">{title}</p>
      {description ? <p className="max-w-md text-sm text-[var(--muted)]">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function LoadingBlock({ rows = 3, label }: { rows?: number; label?: string }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-live="polite">
      {label ? <p className="text-sm text-[var(--muted)]">{label}</p> : null}
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton h-12 w-full" />
      ))}
    </div>
  );
}

export function Progress({ value, max = 100, className }: { value: number; max?: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-[var(--surface-3)]', className)} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--cyan)] transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Badge({ tone = 'default', children }: { tone?: 'default' | 'accent' | 'cyan' | 'danger' | 'warn'; children: ReactNode }) {
  return <span className={cn('badge', tone !== 'default' && `badge-${tone}`)}>{children}</span>;
}

/* ---------------------------------- modal --------------------------------- */

export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={onClose}>
      <div className={cn('card fade-in mt-10 w-full p-5', wide ? 'max-w-3xl' : 'max-w-lg')} onClick={(event) => event.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-[var(--ink)]">{title}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close dialog">
            ✕
          </button>
        </div>
        {children}
        {footer ? <div className="mt-4 flex justify-end gap-2">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ---------------------------------- toast --------------------------------- */

interface Toast {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

const ToastContext = createContext<{ push: (message: string, tone?: Toast['tone']) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const push = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    counter.current += 1;
    const id = counter.current;
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((toast) => toast.id !== id)), 4200);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'fade-in rounded-xl border px-3.5 py-2.5 text-sm shadow-lg backdrop-blur',
              toast.tone === 'success' && 'border-[var(--accent)]/45 bg-[var(--accent)]/12 text-[var(--ink)]',
              toast.tone === 'error' && 'border-[var(--danger)]/45 bg-[var(--danger)]/12 text-[var(--ink)]',
              toast.tone === 'info' && 'border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--ink)]',
            )}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

/* ---------------------------------- misc ---------------------------------- */

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-[var(--danger)]/45 bg-[var(--danger)]/10 px-3 py-2 text-sm text-[var(--danger)]" role="alert">
      {children}
    </div>
  );
}

export function InfoNote({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-[var(--cyan)]/35 bg-[var(--cyan)]/8 px-3 py-2 text-sm text-[var(--ink-soft)]">{children}</div>;
}

export function KeyValue({ items }: { items: Array<{ label: ReactNode; value: ReactNode }> }) {
  return (
    <dl className="grid gap-2 sm:grid-cols-2">
      {items.map((item, index) => (
        <div key={index} className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2">
          <dt className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">{item.label}</dt>
          <dd className="mt-0.5 text-sm text-[var(--ink)]">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
