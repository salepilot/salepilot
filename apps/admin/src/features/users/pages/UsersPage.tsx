import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, EmptyState, FormField, Icon, Input, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useMediaQuery, useOnlineStatus, usePageTitle, useResource } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { PAGE_SIZE, RESOURCE, SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH, TABLE_MEDIA_QUERY } from '@/shared/lib';
import { ErrorState, ListToolbar, LoadingRegion, Pagination, SELECT_CLASSES } from '@/shared/ui';
import { fetchTenantOptions, fetchUsers } from '../api/usersApi';
import { USER_STATUSES } from '../api/userSchema';
import { InviteDialog } from '../components/UserDialogs';
import { UserCards, UsersTable } from '../components/UsersList';
import { hasUsersParams, parseUsersParams, toUsersSearch, totalPagesOf, type UsersParams } from '../lib/usersParams';

/**
 * Usuarios (patrón 1F «listado con búsqueda y filtros»): búsqueda por nombre o correo, estado, negocio y página en la URL;
 * tabla compacta desde `xl`, tarjetas por debajo. El correo llega enmascarado y no hay botón de revelarlo ni de copiarlo.
 * «Invitar» exige `user:invite` (el servidor decide; ocultar el botón es solo UX).
 */
const UsersPage = () => {
  usePageTitle('routeTitles.users');
  const [search, setSearch] = useSearchParams();
  const { can } = useSession();
  const online = useOnlineStatus();
  const isTable = useMediaQuery(TABLE_MEDIA_QUERY);
  const params = useMemo(() => parseUsersParams(search), [search]);
  const canRead = can('user:read');
  const canInvite = can('user:invite');
  const key = `${params.q}|${params.status ?? ''}|${params.tenantId}|${params.page}`;
  const { data, error, isLoading, isRefreshing, refresh } = useResource(key, (signal) => fetchUsers(params, signal), canRead);

  const [queryEdit, setQueryEdit] = useState<string | null>(null);
  const queryDraft = queryEdit ?? params.q;
  const [inviteOpen, setInviteOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const tenantOptions = useResource(RESOURCE.tenantOptions, (signal) => fetchTenantOptions(signal), inviteOpen && can('tenant:read'));

  const update = useCallback(
    (next: Partial<UsersParams>): void => setSearch((current) => toUsersSearch({ ...parseUsersParams(current), ...next }, current), { replace: true }),
    [setSearch],
  );
  const clear = useCallback((): void => {
    setQueryEdit(null);
    setSearch((current) => toUsersSearch({ q: '', status: null, tenantId: '', page: 1 }, current), { replace: true });
  }, [setSearch]);

  useEffect(() => {
    if (queryEdit === null) return undefined;
    const timer = window.setTimeout(() => {
      const clean = queryEdit.trim();
      if (clean !== params.q) update({ q: clean, page: 1 });
      setQueryEdit(null);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [queryEdit, params.q, update]);

  const totalPages = data ? totalPagesOf(data.total, PAGE_SIZE) : 1;
  useEffect(() => {
    if (data && !isRefreshing && params.page > totalPages) update({ page: totalPages });
  }, [data, isRefreshing, params.page, totalPages, update]);

  const isDirty = hasUsersParams(search);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';
  const noneAtAll = data !== null && data.total === 0 && !isDirty;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('routeTitles.users')}
        description={t('users.subtitle')}
        actions={
          canInvite ? (
            <Button onClick={() => setInviteOpen(true)}>
              <Icon name="UserPlus" size="sm" />
              {t('users.invite.open')}
            </Button>
          ) : undefined
        }
      />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>

      {forbidden ? (
        <EmptyState title={t('users.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <form
            role="search"
            aria-label={t('users.filters.label')}
            onSubmit={(event) => event.preventDefault()}
            className={`${RESPONSIVE_GRID.filters} rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4`}
          >
            <FormField label={t('users.filters.search')} className="sm:col-span-2">
              <Input
                type="search"
                value={queryDraft}
                maxLength={SEARCH_MAX_LENGTH}
                autoComplete="off"
                placeholder={t('users.filters.searchPlaceholder')}
                startIcon={<Icon name="Search" size="sm" />}
                onChange={(event) => setQueryEdit(event.target.value)}
              />
            </FormField>
            <FormField label={t('users.filters.status')}>
              <select
                className={SELECT_CLASSES}
                value={params.status ?? ''}
                onChange={(event) => update({ status: USER_STATUSES.find((status) => status === event.target.value) ?? null, page: 1 })}
              >
                <option value="">{t('users.filters.allStatuses')}</option>
                {USER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(`users.status.${status}`)}
                  </option>
                ))}
              </select>
            </FormField>
            {isDirty ? (
              <div className="flex items-end">
                <Button type="button" variant="outline" onClick={clear}>
                  <Icon name="X" size="sm" />
                  {t('users.filters.clear')}
                </Button>
              </div>
            ) : null}
          </form>

          <ListToolbar
            isLoading={isLoading}
            summary={data ? t('users.summary', { shown: formatNumber(data.items.length), total: formatNumber(data.total) }) : null}
          />
          {isLoading ? (
            <LoadingRegion>
              <Skeleton className="h-[22rem] rounded-2xl" />
            </LoadingRegion>
          ) : null}
          {error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('users.loadErrorTitle')} onRetry={refresh} /> : null}
          {data && data.items.length === 0 && params.page <= totalPages ? (
            <EmptyState
              title={noneAtAll ? t('users.empty.noneTitle') : t('users.empty.title')}
              description={noneAtAll ? t('users.empty.noneBody') : t('users.empty.body')}
              icon={<Icon name="Users" size="lg" />}
              {...(noneAtAll ? {} : { actionLabel: t('users.empty.action'), actionIcon: <Icon name="X" size="sm" />, onAction: clear })}
            />
          ) : null}
          {data && data.items.length > 0 ? (
            <div aria-busy={isRefreshing} className={isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              {isTable ? <UsersTable users={data.items} /> : <UserCards users={data.items} />}
              <Pagination currentPage={Math.min(params.page, totalPages)} totalPages={totalPages} isBusy={isRefreshing} onPageChange={(page) => update({ page })} />
            </div>
          ) : null}
        </>
      )}

      <InviteDialog
        open={inviteOpen}
        tenants={tenantOptions.data}
        tenantsError={tenantOptions.error}
        onRetryTenants={tenantOptions.refresh}
        onClose={() => setInviteOpen(false)}
        onDone={() => {
          setInviteOpen(false);
          setNotice(t('users.invite.success'));
        }}
      />
    </div>
  );
};

export default UsersPage;
