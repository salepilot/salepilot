import React from 'react';
import { checkUsageLimit } from './pureCalculations';
import { AlertTriangle, CheckCircle, Info, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface LimitMeterProps {
  metricKey?: string;
  label: string;
  used: number;
  limit: number;
  unit?: string;
  compact?: boolean;
  showReassuranceAt100?: boolean;
  className?: string;
}

export const LimitMeter: React.FC<LimitMeterProps> = ({
  metricKey = 'messages_month',
  label,
  used,
  limit,
  unit = 'unidades',
  compact = false,
  showReassuranceAt100 = true,
  className = '',
}) => {
  const { percentage, remaining, isWarning, isExceeded } = checkUsageLimit(used, limit, metricKey);

  const statusColor = isExceeded
    ? 'text-rose-600 dark:text-rose-400'
    : isWarning
    ? 'text-amber-600 dark:text-amber-400'
    : 'text-indigo-600 dark:text-indigo-400';

  const barColor = isExceeded
    ? 'bg-rose-600 dark:bg-rose-500'
    : isWarning
    ? 'bg-amber-500 dark:bg-amber-400'
    : 'bg-indigo-600 dark:bg-indigo-500';

  if (compact) {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div className="flex justify-between items-baseline text-xs">
          <span className="font-semibold text-[var(--color-text)] truncate">{label}</span>
          <span className={`font-bold ${statusColor}`} aria-live="polite">
            {percentage}% ({used.toLocaleString()} / {limit.toLocaleString()})
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={used}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-label={`${label}: ${percentage}% utilizado (${used.toLocaleString()} de ${limit.toLocaleString()})`}
          className="w-full bg-[var(--color-surface-subtle)] h-2 rounded-full overflow-hidden border border-[var(--color-border)]"
        >
          <div
            className={`h-full transition-all duration-300 ${barColor}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={`Límite de consumo para ${label}`}
      className={`p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-xs space-y-3 ${className}`}
    >
      <div className="flex justify-between items-start gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--color-text)]">{label}</h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            {used.toLocaleString()} de {limit.toLocaleString()} {unit} consumidos
          </p>
        </div>

        <div className="text-right">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black ${
              isExceeded
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                : isWarning
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
            }`}
          >
            {isExceeded ? (
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            ) : isWarning ? (
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>({percentage}%)</span>
          </span>
          <p className="text-[10px] text-[var(--color-text-muted)] mt-1 font-medium">
            {isExceeded ? 'Límite alcanzado' : `${remaining.toLocaleString()} disponibles`}
          </p>
        </div>
      </div>

      {/* Accessible progressbar */}
      <div
        role="progressbar"
        aria-valuenow={used}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-label={`${label}: ${percentage}% utilizado (${used.toLocaleString()} de ${limit.toLocaleString()} ${unit})`}
        className="w-full bg-[var(--color-surface-subtle)] h-2.5 rounded-full overflow-hidden border border-[var(--color-border)]"
      >
        <div
          className={`h-full transition-all duration-300 rounded-full ${barColor}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Warning message at 80% */}
      {isWarning && !isExceeded && (
        <div
          role="status"
          className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Info className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="truncate">Has superado el 80% de tu límite mensual.</span>
          </div>
          <Link
            to="/subscription"
            className="text-[11px] font-bold text-amber-900 dark:text-amber-100 underline hover:no-underline shrink-0"
          >
            Ampliar plan
          </Link>
        </div>
      )}

      {/* Controlled degradation notice at 100% */}
      {isExceeded && showReassuranceAt100 && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-rose-900 dark:text-rose-200 text-xs space-y-1.5"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Límite alcanzado (100%)</p>
              <p className="text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed">
                Degradación controlada activa: tus mensajes no se pierden. Las respuestas automáticas se pausarán y las conversaciones se mantendrán en cola para ser atendidas en cuanto actualices tu plan.
              </p>
            </div>
          </div>
          <div className="pt-1 flex justify-end">
            <Link
              to="/subscription"
              className="inline-flex items-center gap-1 text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 px-3 py-1 rounded-lg transition-colors shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ver planes para desbloquear</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};
