import { type ReactNode } from 'react';
import { AlertBanner, ErrorState, EmptyState, Icon, LinkButton, PageHeader } from '@/shared/ui';
import { useOnlineStatus } from '@/shared/hooks';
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
  const isOnline = useOnlineStatus();
  const [searchParams] = useSearchParams();
  const range = parseRange(searchParams.get(RANGE_PARAM));
  const { data, isLoading, isFetching, error, refetch } = useDashboardMetrics(range);

  const kpis = data?.kpis;
  const isEmpty = data !== undefined && !data.hasActivity;

  return (
    <div className="space-y-6" aria-busy={isFetching}>
      <PageHeader title={t('dashboard.title')} description={t('dashboard.subtitle')} actions={<RangeSelector />} />

      {/* Único anuncio de carga de la pantalla; los esqueletos hijos son decorativos. */}
      {isLoading && (
        <div role="status" className="sr-only">
          {t('common.loading')}
        </div>
      )}

      {!isOnline && <AlertBanner variant="warning" title={t('dashboard.offlineTitle')} description={t('dashboard.offlineDesc')} />}

      {onboardingSlot}

      {error ? (
        <ErrorState error={error} title={t('dashboard.loadError')} message={t('dashboard.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : isEmpty ? (
        <>
          <EmptyState
            title={t('dashboard.emptyTitle')}
            description={t('dashboard.emptyDesc')}
            icon={<Icon size="lg" name="MessageSquare" />}
          />
          {/* Destino de navegación: enlace, no botón; `EmptyState` solo admite `onAction`. */}
          <div className="flex justify-center">
            <LinkButton to={CHANNELS_PATH} variant="primary" size="sm">
              <Icon name="Plug" size={14} />
              <span>{t('dashboard.emptyAction')}</span>
            </LinkButton>
          </div>
        </>
      ) : null}

      {/* Sin actividad el vacío es la única señal: los KPIs en cero no se muestran. */}
      {!error && !isEmpty && (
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
        <div className={`${RESPONSIVE_GRID.split} items-stretch`}>
          <div className="lg:col-span-2">
            <ErrorBoundary>
              <SalesChart data={data?.dailySeries ?? []} isLoading={isLoading} />
            </ErrorBoundary>
          </div>
          <div className="h-full">
            <ErrorBoundary>{attentionSlot}</ErrorBoundary>
          </div>
        </div>
      )}
    </div>
  );
};
