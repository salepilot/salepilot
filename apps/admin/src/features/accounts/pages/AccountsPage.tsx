import { useState } from 'react';
import { Button, EmptyState, Icon, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import type { CpAccount } from '@/shared/api';
import { classifyError } from '@/shared/api';
import { useOnlineStatus, usePageTitle, useResource } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { ErrorState, LoadingRegion, RoleBadge } from '@/shared/ui';
import { fetchAccounts } from '../api/accountsApi';
import { AccountRoleDialog } from '../components/AccountRoleDialog';

/**
 * Cuentas (patrón 1F «lista de tarjetas con acción»): las cuentas del Control Plane con su rol, segundo factor y cantidad
 * de permisos. Cambiar el rol exige `cprole:manage` (solo SUPER_ADMIN) y nadie cambia el suyo: el botón de la propia cuenta
 * no aparece, y el servidor lo rechaza de todos modos.
 */
const AccountsPage = () => {
  usePageTitle('routeTitles.accounts');
  const { can, account: me } = useSession();
  const online = useOnlineStatus();
  const canManage = can('cprole:manage');
  const { data, error, isLoading, isRefreshing, refresh, apply } = useResource(RESOURCE.accounts, (signal) => fetchAccounts(signal), canManage);
  const [editing, setEditing] = useState<CpAccount | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canManage || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.accounts')} description={t('accounts.subtitle')} />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      {forbidden ? <EmptyState title={t('accounts.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && isLoading ? (
        <LoadingRegion className={RESPONSIVE_GRID.entity}>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-[10rem] rounded-2xl" />
          ))}
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('accounts.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data && data.length === 0 ? <EmptyState title={t('accounts.emptyTitle')} description={t('accounts.emptyBody')} icon={<Icon name="ShieldCheck" size="lg" />} /> : null}
      {!forbidden && data && data.length > 0 ? (
        <ul aria-busy={isRefreshing} className={`${RESPONSIVE_GRID.entity} ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          {data.map((account) => (
            <li key={account.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
              <div className="min-w-0">
                <h2 className="break-words text-base font-semibold">{account.fullName === '' ? t('common.unnamedAccount') : account.fullName}</h2>
                <p className="break-all text-sm text-[var(--color-text-muted)]">{account.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <RoleBadge role={account.role} />
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-surface-hover)] px-2.5 py-1 text-xs font-medium">
                  <Icon name={account.mfaEnabled ? 'ShieldCheck' : 'ShieldAlert'} size="xs" />
                  {account.mfaEnabled ? t('accounts.mfaOn') : t('accounts.mfaOff')}
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-muted)]">{t('accounts.permissions', { count: account.permissions.length })}</p>
              {account.id === me?.id ? (
                <p className="text-xs text-[var(--color-text-subtle)]">{t('accounts.itsYou')}</p>
              ) : (
                <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setEditing(account)}>
                  <Icon name="UserCog" size="sm" />
                  {t('accounts.changeRole')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <AccountRoleDialog
        account={editing}
        onClose={() => setEditing(null)}
        onDone={(updated) => {
          if (data) apply(data.map((item) => (item.id === updated.id ? updated : item)));
          setEditing(null);
          setNotice(t('accounts.saved'));
        }}
      />
    </div>
  );
};

export default AccountsPage;
