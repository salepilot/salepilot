import type { ButtonHTMLAttributes, ReactNode } from 'react';

export const FIELD_CLASS =
  'w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm text-[var(--color-text)] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

const BUTTON_VARIANTS = {
  primary:
    'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-contrast)] hover:opacity-90',
  secondary:
    'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]',
  danger:
    'border-[var(--color-danger)] bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] hover:opacity-90',
  ghost:
    'border-transparent bg-transparent text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]',
} as const;

type ButtonVariant = keyof typeof BUTTON_VARIANTS;

interface PanelButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export const PanelButton = ({ variant = 'secondary', className = '', type = 'button', ...props }: PanelButtonProps) => (
  <button
    type={type}
    className={`inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${className}`}
    {...props}
  />
);

export const Section = ({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <section className="space-y-2 border-t border-[var(--color-border-subtle)] pt-3 first:border-t-0 first:pt-0">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">{title}</h3>
        {description ? <p className="mt-0.5 text-xs leading-snug text-[var(--color-text-subtle)]">{description}</p> : null}
      </div>
      {action}
    </div>
    <div className="space-y-2">{children}</div>
  </section>
);

export const Toggle = ({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-[var(--color-surface-hover)]">
    <span className="min-w-0">
      <span className="block text-sm font-medium text-[var(--color-text)]">{label}</span>
      {description ? (
        <span className="mt-0.5 block text-xs leading-snug text-[var(--color-text-subtle)]">{description}</span>
      ) : null}
    </span>
    <span className="relative mt-0.5 inline-flex shrink-0">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`flex h-5 w-9 items-center rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-primary)] peer-focus-visible:ring-offset-1 ${
          checked
            ? 'border-[var(--color-primary)] bg-[var(--color-primary)]'
            : 'border-[var(--color-border-strong)] bg-[var(--color-surface-hover)]'
        }`}
      >
        <span
          className={`block size-4 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-0.5'
          }`}
        />
      </span>
    </span>
  </label>
);

export const Badge = ({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'warning' | 'danger' | 'success' | 'primary';
}) => {
  const tones = {
    neutral: 'border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]',
    warning: 'border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
    danger: 'border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]',
    success: 'border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[var(--color-success-text)]',
    primary: 'border-[var(--color-primary)]/40 bg-[var(--color-primary-light)] text-[var(--color-primary)]',
  } as const;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${tones[tone]}`}
    >
      {children}
    </span>
  );
};

export const Stat = ({ label, value, tone }: { label: string; value: string | number; tone?: 'danger' | undefined }) => (
  <div className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-2.5 py-2">
    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">{label}</p>
    <p
      className={`mt-0.5 text-lg font-bold leading-none ${
        tone === 'danger' ? 'text-[var(--color-danger-text)]' : 'text-[var(--color-text)]'
      }`}
    >
      {value}
    </p>
  </div>
);

export const EmptyNote = ({ children }: { children: ReactNode }) => (
  <p className="rounded-lg border border-dashed border-[var(--color-border)] px-3 py-2 text-xs text-[var(--color-text-subtle)]">
    {children}
  </p>
);

export const Field = ({ label, hint, children }: { label: string; hint?: string | undefined; children: ReactNode }) => (
  <label className="block text-xs font-semibold text-[var(--color-text-muted)]">
    <span>{label}</span>
    <span className="mt-1 block">{children}</span>
    {hint ? <span className="mt-1 block text-[11px] font-normal text-[var(--color-text-subtle)]">{hint}</span> : null}
  </label>
);
