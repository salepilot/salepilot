import React from 'react';
import {
  BackButton,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  MaskedValue,
  MoneyText,
  SmartLink,
  SubscriptionStatusChip,
} from '@/shared/ui';
import { panelPath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';

const SAMPLE_PHONE = '+573001234567';
const SAMPLE_AMOUNT = 1250000;
const SAMPLE_DAYS_LEFT = 2;

/** Muestras en vivo de moléculas de navegación, datos personales, dinero y estado de plan: los componentes reales. */
export const DesignSystemMoleculeSamples: React.FC = () => {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('designSystem.samples.molecules.title')}</CardTitle>
        <CardDescription>{t('designSystem.samples.molecules.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.molecules.backButton')}</h4>
          <BackButton fallback={panelPath.designSystem()} label={t('designSystem.samples.molecules.backLabel')} />
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.molecules.smartLink')}</h4>
          <SmartLink to={panelPath.help()} className="text-sm font-semibold text-[var(--color-primary)] underline">
            {t('designSystem.samples.molecules.smartLinkLabel')}
          </SmartLink>
        </div>

        <div className="space-y-2">
          <div>
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.molecules.maskedValue')}</h4>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.molecules.maskedValueDescription')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <MaskedValue value={SAMPLE_PHONE} type="phone" label={t('designSystem.samples.molecules.maskedLabel')} copyable />
            <MaskedValue value={SAMPLE_PHONE} type="phone" revealable={false} />
          </div>
        </div>

        <div className="space-y-2">
          <div>
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.molecules.moneyText')}</h4>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.molecules.moneyTextDescription')}</p>
          </div>
          <div className="flex flex-wrap items-baseline gap-6">
            <MoneyText amount={SAMPLE_AMOUNT} mode="exact" size="lg" />
            <MoneyText amount={SAMPLE_AMOUNT} mode="compact" size="lg" />
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.molecules.statusChip')}</h4>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <SubscriptionStatusChip status="trialing" daysRemaining={SAMPLE_DAYS_LEFT} label={t('designSystem.samples.molecules.chipTrialing')} size="expanded" />
            <SubscriptionStatusChip status="active" label={t('designSystem.samples.molecules.chipActive')} size="expanded" />
            <SubscriptionStatusChip status="past_due" label={t('designSystem.samples.molecules.chipPastDue')} size="expanded" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
