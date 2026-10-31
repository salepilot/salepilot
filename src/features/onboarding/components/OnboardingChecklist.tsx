import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, Badge, Skeleton, ErrorState, Icon, IconButton, Tooltip } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useTrial } from '@/shared/entitlements';
import { useOnboarding, useUpdateOnboardingStep } from '../api/useOnboarding';
import type { OnboardingStepViewModel } from '../api/mappers';

interface OnboardingChecklistProps {
  compact?: boolean;
  className?: string;
  defaultExpanded?: boolean;
}

export const OnboardingChecklist: React.FC<OnboardingChecklistProps> = ({ compact = false, className = '', defaultExpanded = true }) => {
  const { t } = useTranslation();
  const { data: onboarding, isLoading, error, refetch } = useOnboarding();
  const updateStepMutation = useUpdateOnboardingStep();
  const { daysRemaining, isTrialActive } = useTrial();
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [updateFailed, setUpdateFailed] = useState(false);

  if (isLoading) {
    return (
      <Card className={`p-5 space-y-3 ${className}`} aria-hidden="true">
        <Skeleton className="h-6 w-48 rounded-lg" />
        <Skeleton className="h-4 w-72 max-w-full rounded-md" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </Card>
    );
  }

  if (error || !onboarding) {
    return <ErrorState className={className} error={error} title={t('onboarding.loadError')} onRetry={() => void refetch()} />;
  }

  const { steps, isCompleted, percentage } = onboarding;
  const completedCount = steps.filter((step) => step.completed).length;
  const totalCount = steps.length;

  const handleToggle = (step: OnboardingStepViewModel) => {
    setUpdateFailed(false);
    updateStepMutation.mutate({ stepId: step.id, completed: !step.completed }, { onError: () => setUpdateFailed(true) });
  };

  // Activado en el panel: una línea con la opción de ver los pasos; el servidor decide `isCompleted`.
  if (compact && isCompleted && !isExpanded) {
    return (
      <Card role="region" aria-label={t('onboarding.region')} className={className}>
        <div className="flex items-center justify-between gap-3 p-3 sm:px-5">
          <p className="flex items-center gap-2 min-w-0 text-sm text-[var(--color-text)]">
            <Icon size={18} name="CircleCheck" className="shrink-0 text-[var(--color-success-text)]" />
            <span className="min-w-0">{t('onboarding.activatedLine')}</span>
          </p>
          <Tooltip content={t('onboarding.viewSteps')}>
            <IconButton variant="outline" onClick={() => setIsExpanded(true)} aria-expanded={false} aria-label={t('onboarding.viewSteps')}>
              <Icon name="ChevronDown" size={16} />
            </IconButton>
          </Tooltip>
        </div>
      </Card>
    );
  }

  return (
    <Card role="region" aria-label={t('onboarding.region')} className={className}>
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3  bg-[var(--color-surface-subtle)] rounded-t-2xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-[var(--color-text)]">{t('onboarding.title')}</h2>
            {isCompleted ? (
              <Badge variant="success" className="text-xs">
                <Icon size={12} name="Check" className="w-3 h-3 mr-1" />
                {t('onboarding.activated')}
              </Badge>
            ) : (
              <span className="text-xs font-bold text-[var(--color-primary)] bg-[var(--color-primary-light)] px-2.5 py-0.5 rounded-full">
                {t('onboarding.progress', { done: completedCount, total: totalCount })}
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">{isCompleted ? t('onboarding.introDone') : t('onboarding.intro')}</p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          {isTrialActive && (
            <p className="text-xs text-[var(--color-text-muted)] flex items-center gap-1.5 px-3 py-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-full">
              <Icon size={14} name="Clock" className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{t(daysRemaining === 1 ? 'onboarding.trialDays_one' : 'onboarding.trialDays_other', { count: daysRemaining })}</span>
            </p>
          )}

          <Tooltip content={isExpanded ? t('onboarding.collapse') : t('onboarding.expand')}>
            <IconButton
              variant="outline"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? t('onboarding.collapse') : t('onboarding.expand')}
            >
              <Icon name={isExpanded ? 'ChevronUp' : 'ChevronDown'} size={16} />
            </IconButton>
          </Tooltip>
        </div>
      </div>

      <div className="px-4 sm:px-5 pt-3">
        <div
          role="progressbar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('onboarding.progressAria', { done: completedCount, total: totalCount, percentage })}
          className="w-full bg-[var(--color-surface-subtle)] h-2 rounded-full overflow-hidden border border-[var(--color-border)]"
        >
          <div className="h-full bg-[var(--color-success)] rounded-full" style={{ width: `${percentage}%` }} />
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 sm:p-5 space-y-3">
          {updateFailed && (
            <p role="alert" className="text-xs text-[var(--color-danger-text)]">
              {t('onboarding.updateError')}
            </p>
          )}
          <ol className="divide-y divide-[var(--color-border)]">
            {steps.map((step, index) => (
              <li key={step.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <IconButton
                    variant="ghost"
                    onClick={() => handleToggle(step)}
                    disabled={updateStepMutation.isPending}
                    aria-pressed={step.completed}
                    aria-label={step.completed ? t('onboarding.markPending', { label: step.label }) : t('onboarding.markDone', { label: step.label })}
                    className="-m-2 rounded-full"
                  >
                    {step.completed ? (
                      <Icon size={20} name="CircleCheck" className="text-[var(--color-success-text)]" />
                    ) : (
                      <Icon size={20} name="Circle" className="text-[var(--color-text-muted)]" />
                    )}
                  </IconButton>

                  <div className="space-y-0.5 min-w-0">
                    <p className={`text-sm font-bold ${step.completed ? 'line-through text-[var(--color-text-muted)]' : 'text-[var(--color-text)]'}`}>
                      {index + 1}. {step.label}
                    </p>
                    <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">{t(step.description)}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">{t('onboarding.why', { why: t(step.why) })}</p>
                  </div>
                </div>

                <Link
                  to={step.link}
                  className="inline-flex items-center justify-center gap-1 min-h-11 px-3 text-xs font-medium rounded-xl border border-[var(--color-border-strong)] text-[var(--color-text)] self-end sm:self-center shrink-0"
                >
                  <span>{step.completed ? t('onboarding.viewConfig') : t('onboarding.configure')}</span>
                  <Icon size={12} name="ArrowRight" className="w-3 h-3" />
                </Link>
              </li>
            ))}
          </ol>

          {isCompleted && (
            <p role="status" className="p-3.5 bg-[var(--color-success-bg)] text-[var(--color-success-text)] rounded-2xl flex items-center gap-3 text-xs">
              <Icon size={20} name="ShieldCheck" className="w-5 h-5 shrink-0" />
              <span>
                <strong>{t('onboarding.doneTitle')}</strong> {t('onboarding.doneBody')}
              </span>
            </p>
          )}
        </div>
      )}
    </Card>
  );
};
