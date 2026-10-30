import { type ReactNode } from 'react';
import { ErrorState, EmptyState, Icon, LinkButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { ErrorBoundary } from '@/app/errors';
import { useDashboardMetrics } from '../api/useDashboard';
import { CHANNELS_PATH, RANGE_PARAM, parseRange } from '../api/dashboard.constants';
import { SUCCESS_ICON_CLASS } from '../components/dashboard.styles';
import { KpiCard, RangeSelector, SalesChart, UsageSummary } from '../components';
import { useSearchParams } from 'react-router-dom';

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

  const kpis = data?.kpis;
  const isEmpty = data !== undefined && !data.hasActivity;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)] outline-none">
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
        <>
          <EmptyState
            title={t('dashboard.emptyTitle')}
            description={t('dashboard.emptyDesc')}
            icon={<Icon name="MessageSquare" className="w-6 h-6" />}
          />
          <div className="flex justify-center">
            <LinkButton to={CHANNELS_PATH} variant="primary" size="sm">
              <Icon name="Plug" size={14} />
              <span>{t('dashboard.emptyAction')}</span>
            </LinkButton>
          </div>
        </>
      ) : null}

      {!error && (
        <>
          <h2 className="sr-only">{t('dashboard.metrics.sectionTitle')}</h2>
          <div className={RESPONSIVE_GRID.metrics}>
          <KpiCard
            title={t('dashboard.metrics.totalConversations')}
            value={kpis?.totalConversations.formattedValue ?? ''}
            metric={kpis?.totalConversations.metric}
            variation={kpis?.totalConversations.variation}
            icon={<Icon name="MessageSquare" size={24} />}
            isLoading={isLoading}
          />
          <KpiCard
            title={t('dashboard.metrics.closedSales')}
            value={kpis?.closedSales.formattedValue ?? ''}
            metric={kpis?.closedSales.metric}
            variation={kpis?.closedSales.variation}
            icon={<Icon name="ShoppingCart" size={24} />}
            iconColorClass={SUCCESS_ICON_CLASS}
            isLoading={isLoading}
          />
          <KpiCard
            title={t('dashboard.metrics.totalRevenue')}
            value={kpis?.totalRevenueCop.formattedValue ?? ''}
            metric={kpis?.totalRevenueCop.metric}
            variation={kpis?.totalRevenueCop.variation}
            icon={<Icon name="DollarSign" size={24} />}
            iconColorClass={SUCCESS_ICON_CLASS}
            isLoading={isLoading}
          />
          <KpiCard
            title={t('dashboard.metrics.avgResponseTime')}
            value={kpis?.avgResponseTimeSeconds.formattedValue ?? ''}
            variation={kpis?.avgResponseTimeSeconds.variation}
            lowerIsBetter
            icon={<Icon name="Clock" size={24} />}
            isLoading={isLoading}
          />
          <div className="sm:col-span-2 lg:col-span-4 2xl:col-span-1">
            <UsageSummary />
          </div>
        </div>
        </>
      )}

      {!error && !isEmpty && (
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
      )}
    </div>
  );
};

