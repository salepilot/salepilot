import type { ReactNode } from 'react';
import type { MetricNumber } from '@/shared/i18n';

export interface MetricCardProps {
  label: string;
  /** Cifra preparada con `toMetricNumber`: abreviada desde 1.000.000, con el valor exacto en `title` y para lectores. */
  metric?: MetricNumber;
  /** Valor ya formateado (porcentajes). */
  text?: string;
  hint: string;
  icon: ReactNode;
  className?: string;
}

/**
 * Tarjeta de cifra del dashboard: etiqueta arriba, cifra debajo en una sola línea (`nowrap`, tipografía fluida con
 * `clamp()`), `min-w-0` y `overflow-hidden`. Solo la usa esta pantalla; si otra la necesita pasa a `packages/ui`.
 */
export const MetricCard = ({ label, metric, text, hint, icon, className = '' }: MetricCardProps) => {
  const exact = metric?.exact ?? text ?? '';
  return (
    <div className={`min-w-0 overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-sm font-medium text-[var(--color-text-muted)]">{label}</p>
        <span className="shrink-0 text-[var(--color-text-subtle)]">{icon}</span>
      </div>
      <p
        title={exact}
        className="mt-2 overflow-hidden whitespace-nowrap text-[clamp(1.25rem,1rem+1.2vw,1.875rem)] font-bold leading-tight text-[var(--color-text)]"
      >
        <span aria-hidden="true">{metric?.display ?? text}</span>
        <span className="sr-only">{exact}</span>
      </p>
      <p className="mt-1 text-xs text-[var(--color-text-subtle)]">{hint}</p>
    </div>
  );
};
