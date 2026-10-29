/** Colores del aviso de plan (tokens de tema). */
export const BANNER_TONE_CLASS = {
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
  danger: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]',
  neutral: 'bg-[var(--color-surface-subtle)] text-[var(--color-text)]',
  subtle: 'bg-[var(--color-surface)] text-[var(--color-text-muted)] border-b border-[var(--color-border)]',
} as const;

/** Identificadores de la acción del aviso (para analítica). */
export const BANNER_ACTION = {
  reactivate: 'reactivate',
  updatePayment: 'update_payment',
  choosePlan: 'choose_plan',
  upgrade: 'upgrade',
  trialCard: 'trial_card',
  trialPill: 'trial_pill',
} as const;
