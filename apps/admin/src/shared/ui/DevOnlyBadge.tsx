import { t } from '@/shared/i18n';

/** Marca «Solo desarrollo»: lo de una fase futura solo se ve en desarrollo y siempre rotulado así. */
export const DevOnlyBadge = ({ className = '' }: { className?: string }) => (
  <span
    className={`inline-flex shrink-0 items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)] ${className}`}
  >
    {t('nav.devOnly')}
  </span>
);
