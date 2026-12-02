import { LimitMeter, useSubscription } from '@/shared/entitlements';
import { Card, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { USAGE_METRIC_KEY } from '../api/dashboard.constants';

/** Consumo de mensajes del mes, leído de los entitlements que entrega el servidor. */
export const UsageSummary = () => {
  const { t } = useTranslation();
  const { entitlements, isLoading } = useSubscription();

  if (isLoading) {
    return (
      <Card className="p-4">
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="mb-3 h-4 w-40" />
          <Skeleton className="h-3 w-full" />
        </div>
      </Card>
    );
  }

  const limit = entitlements?.limits[USAGE_METRIC_KEY];
  if (limit === undefined) {
    return (
      <Card className="p-4">
        <p role="status" className="text-xs text-[var(--color-text-muted)]">
          {t('dashboard.usage.error')}
        </p>
      </Card>
    );
  }

  return (
    <LimitMeter
      metricKey={USAGE_METRIC_KEY}
      label={t('dashboard.usage.title')}
      used={entitlements?.usage?.[USAGE_METRIC_KEY] ?? 0}
      limit={limit}
      unit={t('dashboard.usage.unit')}
    />
  );
};
