import React, { useEffect, useRef } from 'react';
import { panelPath } from '@/shared/navigation';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useSession } from '@/shared/session';
import { SETUP_GUIDE_ROLES } from '../api/onboarding.constants';
import { OnboardingChecklist } from '../components/OnboardingChecklist';

export const OnboardingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSession();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus({ preventScroll: true });
  }, []);

  const canViewGuide = user?.role ? SETUP_GUIDE_ROLES.some((role) => role === user.role) : false;

  if (user && !canViewGuide) {
    return (
      <div className="py-2">
        <div className={PAGE_WIDTH_CLASSES.form}>
          <EmptyState
            headingLevel="h1"
            icon={<Icon name="ShieldAlert" size={24} />}
            title={t('onboarding.forbiddenTitle')}
            description={t('onboarding.forbiddenDesc')}
            actionLabel={t('onboarding.goToPanel')}
            actionIcon={<Icon name="ArrowRight" size={16} />}
            onAction={() => navigate(panelPath.root())}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="py-2">
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6`}>
        <div className="text-center space-y-2">
          <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-primary-light)] text-[var(--color-primary)]">
            <Icon size={14} name="Sparkles" className="w-3.5 h-3.5" />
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
          <Button variant="primary" size="md" onClick={() => navigate(panelPath.root())} className="w-full sm:w-auto">
            <span>{t('onboarding.goToPanel')}</span>
            <Icon size={16} name="ArrowRight" className="w-4 h-4 ml-1.5" />
          </Button>
        </div>
      </div>
    </div>
  );
};
