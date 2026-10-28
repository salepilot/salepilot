import React from 'react';
import { useSubscription } from '@/shared/entitlements';
import { Card, Button, Badge } from '../atoms';
import { MessageSquare, Check, X, Zap } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';

export const TrialPopup = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const { t } = useTranslation();
  const { setTrialActive, setTrialDays, isTrialActive, trialDaysRemaining } = useSubscription();

  if (!isOpen) return null;

  const handleStartTrial = () => {
    setTrialActive(true);
    setTrialDays(7);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <Card className="w-full max-w-sm p-6 relative shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-text)] rounded-full hover:bg-[var(--color-surface-hover)]"
          aria-label={t('billing.trial.close')}
        >
          <X size={18} />
        </button>

        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--color-success-bg)] text-[var(--color-success-text)] mx-auto flex items-center justify-center shadow-inner">
            <MessageSquare size={24} />
          </div>

          <div>
            <Badge variant="success" className="mb-2">{t('billing.trial.badge')}</Badge>
            <h2 className="text-xl font-extrabold text-[var(--color-text)]">
              {isTrialActive ? t('billing.trial.titleActive') : t('billing.trial.titleInactive')}
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
              {t('billing.trial.description')}
            </p>
          </div>

          <div className="p-3.5 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)] text-left space-y-2 text-xs text-[var(--color-text)]">
            <div className="flex items-center gap-2">
              <Check size={14} className="text-[var(--color-success-text)] flex-shrink-0" />
              <span>{t('billing.trial.benefit_bot')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Check size={14} className="text-[var(--color-success-text)] flex-shrink-0" />
              <span>{t('billing.trial.benefit_leads')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Check size={14} className="text-[var(--color-success-text)] flex-shrink-0" />
              <span>{t('billing.trial.benefit_user')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Check size={14} className="text-[var(--color-success-text)] flex-shrink-0" />
              <span>{t('billing.trial.benefit_card')}</span>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <Button
              variant="primary"
              fullWidth
              onClick={handleStartTrial}
            >
              <Zap size={16} /> <span>{isTrialActive ? t('billing.trial.cta_continue', { count: trialDaysRemaining }) : t('billing.trial.cta_start')}</span>
            </Button>
            <Button
              variant="ghost"
              fullWidth
              onClick={onClose}
              className="text-xs !py-1.5"
            >
              {t('billing.trial.close')}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};
