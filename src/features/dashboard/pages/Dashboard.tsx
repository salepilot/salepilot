import { useSearchParams } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { 
  MessageSquare, 
  Clock, 
  Bot, 
  ArrowUpRight, 
  ShoppingCart, 
  DollarSign, 
  Ticket,
} from 'lucide-react';
import { 
  ErrorState 
} from '@/shared/ui';
import { ErrorBoundary } from '@/app/errors';
import { useDashboardMetrics } from '../api/useDashboard';
import { 
  KpiCard, 
  RangeSelector, 
  SalesChart, 
  AttentionList, 
  UsageSummary 
} from '../components';
import { OnboardingChecklist } from '@/features/onboarding';

export const Dashboard = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const range = searchParams.get('range') || '7d';
  const { data, isLoading, error, refetch } = useDashboardMetrics(range);

  if (error) {
    return (
      <div className="p-8 h-full flex items-center justify-center">
        <ErrorState 
          error={error}
          title="Error al cargar el dashboard" 
          message={error.message}
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const kpis = data?.kpis;

  return (
    <div className="space-y-6 pb-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
      {/* Header & Range Selector */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)]">
            {t('dashboard.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t('dashboard.subtitle')}
          </p>
        </div>
        <RangeSelector />
      </div>

      {/* Onboarding Activation Checklist */}
      <OnboardingChecklist compact={true} defaultExpanded={false} />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:overflow-visible">
        <KpiCard
          title={t('dashboard.metrics.totalConversations')}
          value={kpis?.totalConversations.formattedValue || '0'}
          variation={kpis?.totalConversations.variation}
          icon={<MessageSquare size={24} />}
          isLoading={isLoading}
        />
        <KpiCard
          title={t('dashboard.metrics.avgResponseTime')}
          value={kpis?.avgResponseTimeSeconds.formattedValue || '0s'}
          variation={kpis?.avgResponseTimeSeconds.variation}
          icon={<Clock size={24} />}
          iconColorClass="bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
          isLoading={isLoading}
        />
        <KpiCard
          title={t('dashboard.metrics.botResolutionRate')}
          value={kpis?.botResolutionRate.formattedValue || '0%'}
          variation={kpis?.botResolutionRate.variation}
          icon={<Bot size={24} />}
          iconColorClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
          isLoading={isLoading}
        />
        <KpiCard
          title={t('dashboard.metrics.handoverRate')}
          value={kpis?.handoverRate.formattedValue || '0%'}
          variation={kpis?.handoverRate.variation}
          icon={<ArrowUpRight size={24} />}
          iconColorClass="bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
          isLoading={isLoading}
        />
        <KpiCard
          title={t('dashboard.metrics.orderConversion')}
          value={kpis?.orderConversion.formattedValue || '0%'}
          variation={kpis?.orderConversion.variation}
          icon={<ShoppingCart size={24} />}
          iconColorClass="bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400"
          isLoading={isLoading}
        />
        <KpiCard
          title={t('dashboard.metrics.totalRevenue')}
          value={kpis?.totalRevenueCop.formattedValue || '$0'}
          variation={kpis?.totalRevenueCop.variation}
          icon={<DollarSign size={24} />}
          iconColorClass="bg-success-bg text-success"
          isLoading={isLoading}
        />
        <KpiCard
          title={t('dashboard.metrics.avgTicket')}
          value={kpis?.avgTicketCop.formattedValue || '$0'}
          variation={kpis?.avgTicketCop.variation}
          icon={<Ticket size={24} />}
          iconColorClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400"
          isLoading={isLoading}
        />
        <UsageSummary />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Chart Column */}
        <div className="lg:col-span-2">
          <ErrorBoundary>
            <SalesChart data={data?.dailySeries || []} isLoading={isLoading} />
          </ErrorBoundary>
        </div>

        {/* Attention Column */}
        <div className="h-full">
          <ErrorBoundary>
            <AttentionList />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
};
