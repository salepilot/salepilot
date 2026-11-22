import { EmptyState, Icon, PageHeader, RESPONSIVE_GRID, PAGE_WIDTH_CLASSES } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { ErrorState } from '@/shared/ui';
import { PlanCard } from '../components/PlanCard';
import { PlansSkeleton } from '../components/PlansSkeleton';
import { usePlans } from '../hooks/usePlans';

/**
 * Planes y límites (patrón 1F «listado de pocas tarjetas»): `PageHeader` + tres tarjetas `plans` (1→2→3). Primera
 * carga = esqueleto con el alto final; recarga con datos visibles = atenuado e indicador `aria-live`, sin esqueleto.
 */
const PlansPage = () => {
  usePageTitle('routeTitles.plans');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('plans:read');
  const canEdit = can('plans:write');
  const { data, error, isLoading, isRefreshing, refresh } = usePlans(canRead);

  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} flex flex-col gap-6`}>
      <PageHeader title={t('routeTitles.plans')} description={t('plans.subtitle')} />

      {forbidden ? (
        <EmptyState title={t('plans.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <p role="status" aria-live="polite" className="sr-only">
            {isRefreshing ? t('plans.updating') : ''}
          </p>
          {isLoading ? <PlansSkeleton /> : null}
          {error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('plans.loadErrorTitle')} onRetry={refresh} /> : null}
          {data && data.items.length === 0 ? (
            <EmptyState
              title={t('plans.empty.title')}
              description={t('plans.empty.body')}
              icon={<Icon name="SlidersHorizontal" size="lg" />}
              actionLabel={t('common.retry')}
              actionIcon={<Icon name="RefreshCw" size="sm" />}
              onAction={refresh}
            />
          ) : null}
          {data && data.items.length > 0 ? (
            <div aria-busy={isRefreshing} className={`flex flex-col gap-4 ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
              <p className="text-sm text-[var(--color-text-muted)]">
                {data.version === 0
                  ? t('plans.defaultsNote')
                  : data.updatedAt && data.updatedByRole
                    ? `${t('plans.version', { version: data.version })}. ${t('plans.updatedBy', { date: formatDateTime(data.updatedAt), role: t(`roles.${data.updatedByRole}`) })}`
                    : t('plans.version', { version: data.version })}
              </p>
              <div className={RESPONSIVE_GRID.plans}>
                {data.items.map((plan) => (
                  <PlanCard key={plan.id} plan={plan} commercial={data.commercial} canEdit={canEdit} />
                ))}
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

export default PlansPage;
