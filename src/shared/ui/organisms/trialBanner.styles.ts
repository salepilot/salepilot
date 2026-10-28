import type { TrialUrgency } from '@/shared/entitlements';

/** Colores del aviso de plan (tokens de tema). */
export const BANNER_TONE_CLASS = {
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
  danger: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]',
  neutral: 'bg-[var(--color-surface-subtle)] text-[var(--color-text)]',
  subtle: 'bg-[var(--color-surface)] text-[var(--color-text-muted)] border-b border-[var(--color-border)]',
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
  primary: 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]',
} as const;

/** El aviso de prueba sube de tono cuando quedan pocos días. */
export const trialToneClass = (urgency: TrialUrgency): string => {
  if (urgency === 'critical') return BANNER_TONE_CLASS.danger;
  if (urgency === 'urgent') return BANNER_TONE_CLASS.warning;
  if (urgency === 'notice') return BANNER_TONE_CLASS.info;
  return BANNER_TONE_CLASS.primary;
};

/** Identificadores de la acción del aviso (para analítica). */
export const BANNER_ACTION = {
  reactivate: 'reactivate',
  updatePayment: 'update_payment',
  choosePlan: 'choose_plan',
  upgrade: 'upgrade',
  click: 'click',
} as const;
