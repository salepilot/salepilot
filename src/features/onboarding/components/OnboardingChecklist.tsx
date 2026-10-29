import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Button, Badge, Skeleton } from '@/shared/ui';
import {
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  Clock,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { useOnboarding, useUpdateOnboardingStep, type OnboardingStepItem } from '../api/useOnboarding';
import { useTrial } from '@/shared/entitlements';

interface OnboardingChecklistProps {
  compact?: boolean;
  className?: string;
  defaultExpanded?: boolean;
}

export const OnboardingChecklist: React.FC<OnboardingChecklistProps> = ({
  compact = false,
  className = '',
  defaultExpanded = true,
}) => {
  const { data: onboarding, isLoading, error } = useOnboarding();
  const updateStepMutation = useUpdateOnboardingStep();
  const { daysRemaining, isTrialActive } = useTrial();
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  if (isLoading) {
    return (
      <Card className={`p-5 space-y-3 ${className}`}>
        <Skeleton className="h-6 w-48 rounded-lg" />
        <Skeleton className="h-4 w-72 rounded-md" />
        <div className="space-y-2 pt-2">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </Card>
    );
  }

  if (error || !onboarding) {
    return null;
  }

  const { steps, isCompleted } = onboarding;
  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;

  const handleToggle = (step: OnboardingStepItem) => {
    updateStepMutation.mutate({
      stepId: step.id,
      completed: !step.completed,
    });
  };

  return (
    <Card
      role="region"
      aria-label="Guía de activación inicial"
      className={`border-[var(--color-border)] shadow-xs transition-all ${className}`}
    >
      {/* Header bar */}
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 rounded-t-2xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-extrabold text-[var(--color-text)]">
              Guía de Activación
            </h2>
            {isCompleted ? (
              <Badge variant="success" className="text-[11px] px-2.5 py-0.5">
                <Check className="w-3 h-3 mr-1" />
                Negocio Activado
              </Badge>
            ) : (
              <span className="text-xs font-bold text-[var(--color-primary)] bg-[var(--color-primary-light)] px-2.5 py-0.5 rounded-full">
                {completedCount} de {totalCount} completados
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            {isCompleted
              ? 'Has configurado los pilares esenciales de tu negocio. El bot está listo para atender a tus clientes.'
              : 'Sigue estos pasos prácticos para poner tu bot de ventas en marcha y ver resultados.'}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {isTrialActive && (
            <div className="text-xs text-[var(--color-text-muted)] flex items-center gap-1.5 px-3 py-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-full">
              <Clock className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>
                {daysRemaining} {daysRemaining === 1 ? 'día restante' : 'días restantes'} de prueba
              </span>
            </div>
          )}

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Plegar lista de activación' : 'Desplegar lista de activación'}
            className="p-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-hover)] text-[var(--color-text-muted)] transition-colors"
          >
            {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {/* Progressbar text + bar */}
      <div className="px-4 sm:px-5 pt-3">
        <div
          role="progressbar"
          aria-valuenow={onboarding.percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progreso de activación: ${completedCount} de ${totalCount} completados (${onboarding.percentage}%)`}
          className="w-full bg-[var(--color-surface-subtle)] h-2 rounded-full overflow-hidden border border-[var(--color-border)]"
        >
          <div
            className="h-full bg-emerald-600 transition-all duration-500 rounded-full"
            style={{ width: `${onboarding.percentage}%` }}
          />
        </div>
      </div>

      {/* Collapsible content */}
      {isExpanded && (
        <div className="p-4 sm:p-5 space-y-3">
          <ul className="divide-y divide-[var(--color-border)] space-y-1">
            {steps.map((step, index) => {
              const isStepDone = step.completed;

              return (
                <li
                  key={step.id}
                  className={`pt-3 first:pt-0 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl p-2 transition-colors ${
                    isStepDone ? 'opacity-85' : 'hover:bg-[var(--color-surface-subtle)]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggle(step)}
                      aria-label={`Marcar paso "${step.label}" como ${isStepDone ? 'pendiente' : 'completado'}`}
                      className="mt-0.5 text-[var(--color-primary)] hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] rounded-full"
                    >
                      {isStepDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5 text-[var(--color-text-subtle)] hover:text-[var(--color-primary)]" />
                      )}
                    </button>

                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-xs sm:text-sm font-bold ${
                            isStepDone
                              ? 'line-through text-[var(--color-text-muted)]'
                              : 'text-[var(--color-text)]'
                          }`}
                        >
                          {index + 1}. {step.label}
                        </span>
                        <span className="text-[10px] font-semibold text-[var(--color-text-subtle)] flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {step.estimatedTime}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                        {step.description}
                      </p>
                      <p className="text-[11px] text-[var(--color-text-subtle)] italic">
                        Por qué: {step.why}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <Link to={step.link}>
                      <Button
                        variant={isStepDone ? 'ghost' : 'outline'}
                        size="sm"
                        className="text-xs whitespace-nowrap flex items-center gap-1"
                      >
                        <span>{isStepDone ? 'Ver configuración' : 'Configurar'}</span>
                        <ArrowRight className="w-3 h-3" />
                      </Button>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>

          {isCompleted && (
            <div
              role="status"
              className="mt-4 p-3.5 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 rounded-2xl flex items-center gap-3 text-emerald-900 dark:text-emerald-200 text-xs"
            >
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <p>
                <span className="font-bold">¡Excelente trabajo!</span> Tu negocio está completamente configurado y listo para generar ventas automatizadas.
              </p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};
