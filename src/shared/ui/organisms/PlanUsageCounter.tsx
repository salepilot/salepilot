import React from 'react';
import type { FeatureUsageMetric } from '@/shared/entitlements';
import { Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button, Badge } from '../atoms';

interface PlanUsageCounterProps {
  metric: FeatureUsageMetric;
  icon?: React.ReactNode;
  onUpgrade?: () => void;
  compact?: boolean;
  onSimulateIncrement?: () => void;
}

export const PlanUsageCounter: React.FC<PlanUsageCounterProps> = ({
  metric,
  icon,
  onUpgrade,
  compact = false,
  onSimulateIncrement,
}) => {
  const { label, current, max, remaining, percentage, isComplete, unit } = metric;

  // Determine progress bar color based on percentage
  const getProgressColor = () => {
    if (isComplete) return 'bg-[var(--color-danger)]';
    if (percentage >= 80) return 'bg-[var(--color-warning)]';
    return 'bg-[var(--color-primary)]';
  };

  const getBadgeVariant = () => {
    if (isComplete) return 'danger' as const;
    if (percentage >= 80) return 'warning' as const;
    return 'neutral' as const;
  };

  if (compact) {
    return (
      <div className="space-y-1.5 p-3 rounded-xl bg-[var(--color-surface-subtle)] border border-[var(--color-border)]">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text)] truncate">
            {icon}
            <span className="truncate">{label}</span>
          </div>
          <Badge variant={getBadgeVariant()} className="text-[10px] font-mono">
            {current}/{max}
          </Badge>
        </div>
        <div className="w-full bg-[var(--color-border)] h-1.5 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${getProgressColor()}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] pt-0.5">
          <span>{isComplete ? 'Límite alcanzado' : `Quedan ${remaining} ${unit}`}</span>
          {isComplete && onUpgrade && (
            <button
              onClick={onUpgrade}
              className="text-[var(--color-primary)] font-bold hover:underline cursor-pointer"
            >
              Mejorar plan →
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`p-4 rounded-2xl border transition-all ${
      isComplete 
        ? 'border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)]'
        : percentage >= 80 
        ? 'border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)]'
        : 'border-[var(--color-border)] bg-[var(--color-surface-card)] shadow-xs'
    }`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon && (
            <div className={`p-2 rounded-xl flex-shrink-0 ${
              isComplete
                ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]'
                : 'bg-[var(--color-primary-light)] text-[var(--color-primary)]'
            }`}>
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h4 className="font-bold text-sm text-[var(--color-text)] truncate">{label}</h4>
            <p className="text-xs text-[var(--color-text-muted)]">
              {max === 0 ? 'No disponible en tu plan actual' : `${current} de ${max} ${unit} utilizados`}
            </p>
          </div>
        </div>

        <div className="text-right flex-shrink-0">
          <Badge variant={getBadgeVariant()} className="text-xs font-semibold px-2.5 py-0.5">
            {isComplete ? '100% Completado' : `${percentage}%`}
          </Badge>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-[var(--color-surface-subtle)] h-2 rounded-full overflow-hidden my-3">
        <div
          className={`h-full transition-all duration-300 rounded-full ${getProgressColor()}`}
          style={{ width: `${Math.min(100, percentage)}%` }}
        />
      </div>

      {/* Footer Info & Action */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1 text-xs">
        <div className="flex items-center gap-1.5 text-[var(--color-text-muted)]">
          {isComplete ? (
            <>
              <AlertCircle size={14} className="text-[var(--color-danger-text)] flex-shrink-0" />
              <span className="font-semibold text-[var(--color-danger-text)]">Has alcanzado el límite de tu plan actual</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={14} className="text-[var(--color-success-text)] flex-shrink-0" />
              <span>Te quedan <strong className="text-[var(--color-text)]">{remaining} {unit}</strong> disponibles</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {/* Quick simulation helper if provided */}
          {onSimulateIncrement && !isComplete && (
            <button
              onClick={onSimulateIncrement}
              title="Probar incremento de contador"
              className="text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text)] bg-[var(--color-surface-subtle)] hover:bg-[var(--color-surface-hover)] px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
            >
              +1 {unit.slice(0, -1) || 'unidad'}
            </button>
          )}

          {isComplete && onUpgrade && (
            <Button
              variant="primary"
              size="sm"
              onClick={onUpgrade}
              className="w-full sm:w-auto !py-1.5 !px-3 text-xs shadow-xs"
            >
              <Sparkles size={13} className="mr-1" /> Mejorar Plan
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
