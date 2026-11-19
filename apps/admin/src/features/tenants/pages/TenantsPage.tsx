import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, Icon, PageHeader } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useMediaQuery, useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { ErrorState, ListToolbar, Pagination } from '@/shared/ui';
import { TenantCards } from '../components/TenantCards';
import { TenantsFilters } from '../components/TenantsFilters';
import { TenantsSkeleton } from '../components/TenantsSkeleton';
import { TenantsTable } from '../components/TenantsTable';
import { useTenantsList } from '../hooks/useTenantsList';
import { DEFAULT_SORT, PAGE_SIZE, TABLE_MEDIA_QUERY, type TenantSortField } from '../lib/tenants.constants';
import { hasTenantsParams, parseTenantsParams, toTenantsSearch, totalPagesOf, type TenantsParams } from '../lib/tenantsParams';

/**
 * Negocios (patrón 1F «listado con búsqueda y filtros»): `PageHeader` + barra de filtros + `ListToolbar` con contador
 * honesto + vista única (tarjetas hasta `lg`, tabla compacta desde `xl`) + paginación. Búsqueda, estado, orden y
 * página viven en la URL (`replace`, sin apilar historial). Carga: primera carga = esqueleto con dimensiones finales;
 * cambio de búsqueda o filtro con datos visibles = datos atenuados e indicador `aria-live`, sin esqueleto ni salto.
 */
const TenantsPage = () => {
  usePageTitle('routeTitles.tenants');
  const [search, setSearch] = useSearchParams();
  const { can } = useSession();
  const online = useOnlineStatus();
  const isTable = useMediaQuery(TABLE_MEDIA_QUERY);
  const params = useMemo(() => parseTenantsParams(search), [search]);
  const canRead = can('tenant:read');
  const { data, error, isLoading, isRefreshing, refresh } = useTenantsList(params, canRead);

  const update = useCallback(
    (next: Partial<TenantsParams>): void => {
      setSearch((current) => toTenantsSearch({ ...parseTenantsParams(current), ...next }, current), { replace: true });
    },
    [setSearch],
  );
  const clear = useCallback(
    (): void => setSearch((current) => toTenantsSearch(parseTenantsParams(new URLSearchParams()), current), { replace: true }),
    [setSearch],
  );
  const sortBy = useCallback(
    (field: TenantSortField): void => {
      const sameField = params.sort === field;
      update({ sort: field, dir: sameField ? (params.dir === 'asc' ? 'desc' : 'asc') : field === 'name' ? 'asc' : DEFAULT_SORT.dir, page: 1 });
    },
    [params.sort, params.dir, update],
  );

  // Una página que ya no existe (cambió el filtro o se vació el final de la lista) vuelve a la última.
  const totalPages = data ? totalPagesOf(data.total, PAGE_SIZE) : 1;
  useEffect(() => {
    if (data && !isRefreshing && params.page > totalPages) update({ page: totalPages });
  }, [data, isRefreshing, params.page, totalPages, update]);

  const isDirty = hasTenantsParams(search);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';
  const noneAtAll = data !== null && data.total === 0 && !isDirty;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.tenants')} description={t('tenants.subtitle')} />

      {forbidden ? (
        <EmptyState title={t('tenants.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <TenantsFilters params={params} onChange={update} onClear={clear} isDirty={isDirty} />
          <ListToolbar
            isLoading={isLoading}
            summary={data ? t('tenants.summary', { shown: formatNumber(data.items.length), total: formatNumber(data.total) }) : null}
          />
          <p role="status" aria-live="polite" className="sr-only">
            {isRefreshing ? t('tenants.updating') : data && !isLoading ? t('tenants.updated', { total: formatNumber(data.total) }) : ''}
          </p>
          {isLoading ? <TenantsSkeleton /> : null}
          {error !== null && !isLoading && !isRefreshing ? (
            <ErrorState error={error} title={t('tenants.loadErrorTitle')} onRetry={refresh} />
          ) : null}
          {data && data.items.length === 0 && params.page <= totalPages ? (
            <EmptyState
              title={noneAtAll ? t('tenants.empty.noneTitle') : t('tenants.empty.title')}
              description={noneAtAll ? t('tenants.empty.noneBody') : t('tenants.empty.body')}
              icon={<Icon name="Store" size="lg" />}
              {...(noneAtAll ? {} : { actionLabel: t('tenants.empty.action'), actionIcon: <Icon name="X" size="sm" />, onAction: clear })}
            />
          ) : null}
          {data && data.items.length > 0 ? (
            <div aria-busy={isRefreshing} className={isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              {isTable ? <TenantsTable tenants={data.items} params={params} onSort={sortBy} /> : <TenantCards tenants={data.items} />}
              <Pagination currentPage={Math.min(params.page, totalPages)} totalPages={totalPages} isBusy={isRefreshing} onPageChange={(page) => update({ page })} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

export default TenantsPage;
