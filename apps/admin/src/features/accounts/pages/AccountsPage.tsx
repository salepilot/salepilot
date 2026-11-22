import { useCallback, useState } from 'react';
import { EmptyState, Icon, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { useCpQuery, type CpAccount } from '@/shared/api';
import { useMediaQuery, usePageTitle } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { ErrorState, ListToolbar, LoadingRegion } from '@/shared/ui';
import { fetchAccounts } from '../api/accountsApi';
import { AccountCards, AccountsTable } from '../components/AccountsList';
import { MfaResetDialog } from '../components/MfaResetDialog';
import { useAccountMfaReset } from '../hooks/useAccountMfaReset';
import { ACCOUNTS_SKELETON_ROWS, ACCOUNTS_TABLE_MEDIA_QUERY, MFA_ENROLL_WINDOW_HOURS } from '../lib/accounts.constants';

const ACCOUNTS_QUERY_KEY = 'cp-accounts';

const AccountsSkeleton = ({ isTable }: { isTable: boolean }) => (
  <LoadingRegion>
    {isTable ? (
      <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)]">
        <Skeleton className="h-11 rounded-none" />
        {Array.from({ length: ACCOUNTS_SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="mt-px h-[4.25rem] rounded-none opacity-60" />
        ))}
      </div>
    ) : (
      <div className={RESPONSIVE_GRID.entity}>
        {Array.from({ length: ACCOUNTS_SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-[10rem] rounded-2xl" />
        ))}
      </div>
    )}
  </LoadingRegion>
);

/**
 * Cuentas del Control Plane (patrón 1F «listado»; mínimo: sin búsqueda porque son pocas cuentas internas). `PageHeader`
 * + `ListToolbar` con contador honesto + una sola vista (tarjetas hasta `lg`, tabla desde `lg`). Acción por fila de solo
 * icono «Restablecer segundo factor» con `cprole:manage` y nunca sobre la propia cuenta. El servidor decide cada petición.
 */
const AccountsPage = () => {
  usePageTitle('routeTitles.accounts');
  const { account: me, can } = useSession();
  const canManage = can('cprole:manage');
  const isTable = useMediaQuery(ACCOUNTS_TABLE_MEDIA_QUERY);
  const query = useCpQuery(ACCOUNTS_QUERY_KEY, fetchAccounts, canManage);
  const { data, setData, refresh } = query;
  const [notice, setNotice] = useState<string | null>(null);

  const onDone = useCallback(
    (updated: CpAccount): void => {
      setData((current) => current?.map((item) => (item.id === updated.id ? updated : item)) ?? current);
      setNotice(
        t('accounts.reset.success', { name: updated.fullName.trim() || t('common.unnamedAccount'), hours: MFA_ENROLL_WINDOW_HOURS }),
      );
    },
    [setData],
  );
  const reset = useAccountMfaReset(onDone, refresh);
  const openReset = (target: CpAccount): void => {
    setNotice(null);
    reset.open(target);
  };

  const forbidden = !canManage || query.isForbidden;
  const listProps = { accounts: data ?? [], currentAccountId: me?.id ?? null, canReset: canManage, onReset: openReset };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.accounts')} description={t('accounts.subtitle')} />

      <p
        role="status"
        aria-live="polite"
        className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}
      >
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>

      {forbidden ? (
        <EmptyState title={t('accounts.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <ListToolbar isLoading={query.isLoading} summary={data ? t('accounts.summary', { count: formatNumber(data.length) }) : null} />
          {query.isLoading ? <AccountsSkeleton isTable={isTable} /> : null}
          {query.error !== null && !query.isLoading && !query.isRefreshing ? (
            <ErrorState error={query.error} title={t('accounts.loadErrorTitle')} onRetry={refresh} />
          ) : null}
          {data && data.length === 0 ? (
            <EmptyState title={t('accounts.empty.title')} description={t('accounts.empty.body')} icon={<Icon name="Users" size="lg" />} />
          ) : null}
          {data && data.length > 0 ? (
            <div aria-busy={query.isRefreshing} className={query.isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              {isTable ? <AccountsTable {...listProps} /> : <AccountCards {...listProps} />}
            </div>
          ) : null}
        </>
      )}

      <MfaResetDialog state={reset} />
    </div>
  );
};

export default AccountsPage;
