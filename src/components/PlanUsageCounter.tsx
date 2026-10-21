import React from 'react';
import { FeatureUsageMetric } from '../context/SubscriptionContext';
import { Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button, Badge } from './ui';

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
    if (isComplete) return 'bg-red-500';
    if (percentage >= 80) return 'bg-amber-500';
    return 'bg-indigo-600';
  };

  const getBadgeVariant = () => {
    if (isComplete) return 'danger' as const;
    if (percentage >= 80) return 'warning' as const;
    return 'neutral' as const;
  };

  if (compact) {
    return (
      <div className="space-y-1.5 p-3 rounded-xl bg-gray-50 border border-gray-100">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-gray-800 truncate">
            {icon}
            <span className="truncate">{label}</span>
          </div>
          <Badge variant={getBadgeVariant()} className="text-[10px] font-mono">
            {current}/{max}
          </Badge>
        </div>
        <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${getProgressColor()}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-gray-500 pt-0.5">
          <span>{isComplete ? 'Límite alcanzado' : `Quedan ${remaining} ${unit}`}</span>
          {isComplete && onUpgrade && (
            <button
              onClick={onUpgrade}
              className="text-primary font-bold hover:underline cursor-pointer"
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
        ? 'border-red-200 bg-red-50/30' 
        : percentage >= 80 
        ? 'border-amber-200 bg-amber-50/20' 
        : 'border-gray-100 bg-white shadow-xs'
    }`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon && (
            <div className={`p-2 rounded-xl flex-shrink-0 ${
              isComplete ? 'bg-red-100 text-red-700' : 'bg-indigo-50 text-primary'
            }`}>
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h4 className="font-bold text-sm text-gray-900 truncate">{label}</h4>
            <p className="text-xs text-gray-500">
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
      <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden my-3">
        <div
          className={`h-full transition-all duration-300 rounded-full ${getProgressColor()}`}
          style={{ width: `${Math.min(100, percentage)}%` }}
        />
      </div>

      {/* Footer Info & Action */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1 text-xs">
        <div className="flex items-center gap-1.5 text-gray-600">
          {isComplete ? (
            <>
              <AlertCircle size={14} className="text-red-500 flex-shrink-0" />
              <span className="font-semibold text-red-600">Has alcanzado el límite de tu plan actual</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={14} className="text-emerald-600 flex-shrink-0" />
              <span>Te quedan <strong className="text-gray-900">{remaining} {unit}</strong> disponibles</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          {/* Quick simulation helper if provided */}
          {onSimulateIncrement && !isComplete && (
            <button
              onClick={onSimulateIncrement}
              title="Probar incremento de contador"
              className="text-[11px] text-gray-500 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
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
