import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Icon } from './Icon';

export interface ConfidenceBadgeProps {
  /** Confianza 0–100; la decide el servidor, el front la muestra tal cual. */
  value: number;
  className?: string;
}

/** Confianza de la respuesta del bot o del asistente: texto visible, no solo icono. */
export const ConfidenceBadge: React.FC<ConfidenceBadgeProps> = ({ value, className = '' }) => {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-success-text)]/20 bg-[var(--color-success-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-success-text)] ${className}`}
    >
      <Icon name="BadgeCheck" size={12} className="shrink-0" />
      <span>{t('common.sources.confidence', { value })}</span>
    </span>
  );
};
