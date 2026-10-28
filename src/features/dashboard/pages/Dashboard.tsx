import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MessageSquare, Clock, ShoppingCart, DollarSign } from 'lucide-react';
import { ErrorState, EmptyState, Button } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ErrorBoundary } from '@/app/errors';
import { useDashboardMetrics } from '../api/useDashboard';
import { CHANNELS_PATH, RANGE_PARAM, parseRange } from '../api/dashboard.constants';
import { SUCCESS_ICON_CLASS } from '../components/dashboard.styles';
import { KpiCard, RangeSelector, SalesChart, UsageSummary } from '../components';

interface DashboardProps {
  /** Guía de activación: la aporta la capa de aplicación (las features no se importan entre sí). */
  onboardingSlot?: ReactNode;
  /** Lista de conversaciones que esperan asesor. */
  attentionSlot?: ReactNode;
}

export const Dashboard = ({ onboardingSlot, attentionSlot }: DashboardProps) => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const range = parseRange(searchParams.get(RANGE_PARAM));
  const { data, isLoading, error, refetch } = useDashboardMetrics(range);
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus();
  }, []);

  const kpis = data?.kpis;
  const isEmpty = data !== undefined && !data.hasActivity;

  return (
    <div className="space-y-6 pb-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
            {t('dashboard.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('dashboard.subtitle')}</p>
        </div>
        <RangeSelector />
      </div>

      {onboardingSlot}

      {error ? (
        <ErrorState error={error} title={t('dashboard.loadError')} message={t('dashboard.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : isEmpty ? (
        <EmptyState
          title={t('dashboard.emptyTitle')}
          description={t('dashboard.emptyDesc')}
          icon={<MessageSquare aria-hidden="true" className="w-6 h-6" />}
        />
      ) : null}

      {isEmpty && (
        <div className="flex justify-center -mt-2">
          <Link to={CHANNELS_PATH}>
            <Button variant="primary">{t('dashboard.emptyAction')}</Button>
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {!error && (
          <>
            <KpiCard
              title={t('dashboard.metrics.totalConversations')}
              value={kpis?.totalConversations.formattedValue ?? ''}
              variation={kpis?.totalConversations.variation}
              icon={<MessageSquare size={24} />}
              isLoading={isLoading}
            />
            <KpiCard
              title={t('dashboard.metrics.closedSales')}
              value={kpis?.closedSales.formattedValue ?? ''}
              variation={kpis?.closedSales.variation}
              icon={<ShoppingCart size={24} />}
              iconColorClass={SUCCESS_ICON_CLASS}
              isLoading={isLoading}
            />
            <KpiCard
              title={t('dashboard.metrics.totalRevenue')}
              value={kpis?.totalRevenueCop.formattedValue ?? ''}
              variation={kpis?.totalRevenueCop.variation}
              icon={<DollarSign size={24} />}
              iconColorClass={SUCCESS_ICON_CLASS}
              isLoading={isLoading}
            />
            <KpiCard
              title={t('dashboard.metrics.avgResponseTime')}
              value={kpis?.avgResponseTimeSeconds.formattedValue ?? ''}
              variation={kpis?.avgResponseTimeSeconds.variation}
              lowerIsBetter
              icon={<Clock size={24} />}
              isLoading={isLoading}
            />
          </>
        )}
        <UsageSummary />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2">
          <ErrorBoundary>
            <SalesChart data={data?.dailySeries ?? []} isLoading={isLoading} />
          </ErrorBoundary>
        </div>
        <div className="h-full">
          <ErrorBoundary>
            {attentionSlot}
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
};
