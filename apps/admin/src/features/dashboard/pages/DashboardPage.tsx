import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, Icon, IconButton, PageHeader } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { usePageTitle, useOnlineStatus } from '@/shared/hooks';
import { formatTime, t } from '@/shared/i18n';
import { todayBogota } from '@/shared/lib';
import { ErrorState } from '@/shared/ui';
import { DashboardFilters } from '../components/DashboardFilters';
import { DashboardSkeleton } from '../components/DashboardSkeleton';
import { HealthBadge } from '../components/HealthBadge';
import { OverviewContent } from '../components/OverviewContent';
import { useOverview } from '../hooks/useOverview';
import { MAX_RANGE_DAYS } from '../lib/dashboard.constants';
import { hasDashboardParams, parseDashboardParams, toSearchParams, type DashboardParams } from '../lib/dashboardParams';
import { addDays, rangeLength } from '../lib/dateRange';

/**
 * Panel (Dashboard) del Control Plane. Patrón 1F «resumen con métricas»: `PageHeader` + barra de filtros + rejilla
 * `metrics` + gráficas con alternativa de tabla. Rango y filtros viven en la URL (`replace`, sin apilar historial).
 * Carga: primera carga = esqueleto con dimensiones finales; recarga con datos = datos atenuados e indicador discreto.
 */
const DashboardPage = () => {
  usePageTitle('routeTitles.dashboard');
  const [search, setSearch] = useSearchParams();
  const { can } = useSession();
  const online = useOnlineStatus();
  const today = todayBogota();
  const params = useMemo(() => parseDashboardParams(search, today), [search, today]);
  const canRead = can('metrics:read_aggregate');
  const { data, error, isLoading, isRefreshing, updatedAt, refresh } = useOverview(params, canRead);

  const update = useCallback(
    (next: Partial<DashboardParams>): void => {
      setSearch((current) => toSearchParams({ ...parseDashboardParams(current, todayBogota()), ...next }, todayBogota(), current), { replace: true });
    },
    [setSearch],
  );
  const clear = useCallback(
    (): void => setSearch((current) => toSearchParams({ ...parseDashboardParams(new URLSearchParams(), todayBogota()) }, todayBogota(), current), { replace: true }),
    [setSearch],
  );
  const widen = useCallback((): void => {
    const length = rangeLength(params.from, params.to);
    const nextLength = Math.min(MAX_RANGE_DAYS, length * 3);
    update({ from: addDays(params.to, 1 - nextLength), to: params.to });
  }, [params.from, params.to, update]);

  const isDirty = hasDashboardParams(search);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('routeTitles.dashboard')}
        description={t('dashboard.subtitle')}
        badges={data && !forbidden ? <HealthBadge health={data.health} /> : undefined}
        actions={
          forbidden ? undefined : (
            <>
              {updatedAt ? <p className="text-sm text-[var(--color-text-muted)]">{t('dashboard.updatedAt', { time: formatTime(updatedAt) })}</p> : null}
              <IconButton aria-label={t('dashboard.refresh')} variant="outline" icon={<Icon name="RefreshCw" size="sm" className={isRefreshing ? 'animate-spin' : ''} />} onClick={refresh} />
            </>
          )
        }
      />

      {forbidden ? (
        <EmptyState title={t('dashboard.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <DashboardFilters params={params} canFilterTenant={can('tenant:read')} onChange={update} onClear={clear} isDirty={isDirty} />
          <p role="status" aria-live="polite" className="sr-only">
            {isRefreshing ? t('dashboard.updating') : data ? t('dashboard.updated') : ''}
          </p>
          {isLoading ? <DashboardSkeleton /> : null}
          {error !== null && !isLoading && !isRefreshing ? (
            <ErrorState error={error} title={t('dashboard.loadErrorTitle')} onRetry={refresh} />
          ) : null}
          {data ? (
            <div aria-busy={isRefreshing} className={isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <OverviewContent overview={data} view={params.view} onViewChange={(view) => update({ view })} onWiden={widen} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

export default DashboardPage;
