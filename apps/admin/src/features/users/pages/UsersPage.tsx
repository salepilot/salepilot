import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, Icon, PageHeader, PAGE_WIDTH_CLASSES } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useMediaQuery, useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { ErrorState, ListToolbar, Pagination } from '@/shared/ui';
import type { CpUser } from '../api/userSchema';
import { UserCards } from '../components/UserCards';
import { ResetDialog, RoleDialog } from '../components/UserDialogs';
import { UsersFilters } from '../components/UsersFilters';
import { UsersSkeleton } from '../components/UsersSkeleton';
import { UsersTable } from '../components/UsersTable';
import { useAccessReset, useRoleChange, useUsersList } from '../hooks/useUsers';
import { PAGE_SIZE, TABLE_MEDIA_QUERY } from '../lib/users.constants';
import { hasUsersParams, parseUsersParams, toUsersSearch, totalPagesOf, type UsersParams } from '../lib/usersParams';

/**
 * Usuarios (patrón 1F «listado con búsqueda y filtros»): `PageHeader` + filtros en la URL (`replace`) + `ListToolbar`
 * con contador honesto + vista única (tarjetas hasta `lg`, tabla compacta desde `xl`) + paginación. El correo siempre va
 * enmascarado. Cambiar el rol y restablecer el acceso piden confirmación con motivo; las acciones solo aparecen con su
 * permiso (UX: decide el servidor).
 */
const UsersPage = () => {
  usePageTitle('routeTitles.users');
  const [search, setSearch] = useSearchParams();
  const { can } = useSession();
  const online = useOnlineStatus();
  const isTable = useMediaQuery(TABLE_MEDIA_QUERY);
  const params = useMemo(() => parseUsersParams(search), [search]);
  const canRead = can('user:read');
  const { data, error, isLoading, isRefreshing, refresh, setData } = useUsersList(params, canRead);
  const [notice, setNotice] = useState<string | null>(null);

  const update = useCallback(
    (next: Partial<UsersParams>): void => setSearch((current) => toUsersSearch({ ...parseUsersParams(current), ...next }, current), { replace: true }),
    [setSearch],
  );
  const clear = useCallback((): void => setSearch((current) => toUsersSearch(parseUsersParams(new URLSearchParams()), current), { replace: true }), [setSearch]);

  const onRoleDone = useCallback(
    (user: CpUser): void => {
      setData((current) => (current ? { ...current, items: current.items.map((item) => (item.id === user.id ? user : item)) } : current));
      setNotice(t('users.roleDialog.saved', { name: user.fullName }));
    },
    [setData],
  );
  const onResetDone = useCallback((user: CpUser): void => setNotice(t('users.resetDialog.saved', { name: user.fullName })), []);
  const role = useRoleChange(onRoleDone);
  const reset = useAccessReset(onResetDone);

  const totalPages = data ? totalPagesOf(data.total, PAGE_SIZE) : 1;
  useEffect(() => {
    if (data && !isRefreshing && params.page > totalPages) update({ page: totalPages });
  }, [data, isRefreshing, params.page, totalPages, update]);

  const isDirty = hasUsersParams(search);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';
  const noneAtAll = data !== null && data.total === 0 && !isDirty;
  const actions = { canChangeRole: can('user:role_change'), canReset: can('user:reset_access'), onChangeRole: role.open, onReset: reset.open };

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} flex flex-col gap-6`}>
      <PageHeader title={t('routeTitles.users')} description={t('users.subtitle')} />

      {forbidden ? (
        <EmptyState title={t('users.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <UsersFilters params={params} onChange={update} onClear={clear} isDirty={isDirty} />
          <ListToolbar isLoading={isLoading} summary={data ? t('users.summary', { shown: formatNumber(data.items.length), total: formatNumber(data.total) }) : null} />
          <p role="status" aria-live="polite" className="sr-only">
            {isRefreshing ? t('users.updating') : (notice ?? '')}
          </p>
          {notice !== null ? (
            <p className="flex items-center gap-2 rounded-xl bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]" aria-hidden="true">
              <Icon name="CircleCheck" size="sm" />
              {notice}
            </p>
          ) : null}
          {isLoading ? <UsersSkeleton /> : null}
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
              {isTable ? <UsersTable users={data.items} {...actions} /> : <UserCards users={data.items} {...actions} />}
              <Pagination currentPage={Math.min(params.page, totalPages)} totalPages={totalPages} isBusy={isRefreshing} onPageChange={(page) => update({ page })} />
            </div>
          ) : null}
          <RoleDialog state={role} canGrantAdmin={can('user:role_grant_admin')} />
          <ResetDialog state={reset} />
        </>
      )}
    </div>
  );
};

export default UsersPage;
