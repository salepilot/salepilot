import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui';
import { Sparkles, ArrowRight } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '@/shared/session';
import { PANEL_PATHS } from '@/app/router/paths';
import { OnboardingChecklist } from '../components/OnboardingChecklist';

export const OnboardingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSession();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus();
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[var(--color-surface-subtle)] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-primary-light)] text-[var(--color-primary)]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('onboarding.pageBadge')}</span>
          </p>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl sm:text-3xl font-bold text-[var(--color-text)] tracking-tight outline-none">
            {user?.fullName ? t('onboarding.pageTitle', { name: user.fullName }) : t('onboarding.pageTitleNoName')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] max-w-lg mx-auto">{t('onboarding.pageDesc')}</p>
        </div>

        <OnboardingChecklist defaultExpanded />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <p className="text-xs text-[var(--color-text-muted)] text-center sm:text-left">{t('onboarding.pageFooter')}</p>
          <Button variant="primary" size="md" onClick={() => navigate(PANEL_PATHS.root)} className="w-full sm:w-auto">
            <span>{t('onboarding.goToPanel')}</span>
            <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
};
