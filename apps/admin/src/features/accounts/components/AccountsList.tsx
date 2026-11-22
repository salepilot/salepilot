import { Badge, Icon, IconButton, RESPONSIVE_GRID } from '@salepilot/ui';
import type { CpAccount } from '@/shared/api';
import { t } from '@/shared/i18n';
import { RoleBadge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableRowHeader } from '@/shared/ui';
import { AccountMfaBadge, RecoveryCount } from './AccountMfaBadge';

export interface AccountsListProps {
  accounts: readonly CpAccount[];
  /** Cuenta de la sesión: nunca se ofrece restablecer su propio segundo factor. */
  currentAccountId: string | null;
  /** Solo con `cprole:manage` (UX: el servidor exige además el rol SUPER_ADMIN). */
  canReset: boolean;
  onReset: (account: CpAccount) => void;
}

const displayName = (account: CpAccount): string => account.fullName.trim() || t('common.unnamedAccount');

const ResetButton = ({ account, onReset }: { account: CpAccount; onReset: (account: CpAccount) => void }) => (
  <IconButton
    aria-label={t('accounts.reset.action', { name: displayName(account) })}
    variant="ghost"
    icon={<Icon name="KeyRound" size="sm" />}
    onClick={() => onReset(account)}
  />
);

const NameCell = ({ account, isSelf }: { account: CpAccount; isSelf: boolean }) => (
  <>
    <span className="flex min-w-0 items-center gap-2">
      <span className="truncate font-semibold text-[var(--color-text)]" title={displayName(account)}>
        {displayName(account)}
      </span>
      {isSelf ? (
        <Badge variant="neutral" size="sm">
          {t('accounts.you')}
        </Badge>
      ) : null}
    </span>
    <span className="block truncate text-xs font-normal text-[var(--color-text-muted)]" title={account.email}>
      {account.email}
    </span>
  </>
);

/** Tabla de cuentas (desde `lg`): 5 columnas, acción por fila solo icono (44×44) y nunca sobre la propia cuenta. */
export const AccountsTable = ({ accounts, currentAccountId, canReset, onReset }: AccountsListProps) => (
  <Table aria-label={t('accounts.tableLabel')} density="compact" className="table-fixed">
    <colgroup>
      <col className="w-[34%]" />
      <col className="w-[18%]" />
      <col className="w-[20%]" />
      <col className="w-[18%]" />
      <col className="w-[10%]" />
    </colgroup>
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        <TableHead>{t('accounts.columns.account')}</TableHead>
        <TableHead>{t('accounts.columns.role')}</TableHead>
        <TableHead>{t('accounts.columns.mfa')}</TableHead>
        <TableHead>{t('accounts.columns.codes')}</TableHead>
        <TableHead className="text-right">
          <span className="sr-only">{t('accounts.columns.actions')}</span>
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {accounts.map((account) => {
        const isSelf = account.id === currentAccountId;
        return (
          <TableRow key={account.id}>
            <TableRowHeader className="min-w-0">
              <NameCell account={account} isSelf={isSelf} />
            </TableRowHeader>
            <TableCell>
              <RoleBadge role={account.role} />
            </TableCell>
            <TableCell>
              <AccountMfaBadge account={account} />
            </TableCell>
            <TableCell>
              <RecoveryCount account={account} />
            </TableCell>
            <TableCell className="text-right">{canReset && !isSelf ? <ResetButton account={account} onReset={onReset} /> : null}</TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

/** Tarjetas de cuentas (hasta `lg`; rejilla `entity` 1→2→3). Mismos datos y la misma acción que la tabla. */
export const AccountCards = ({ accounts, currentAccountId, canReset, onReset }: AccountsListProps) => (
  <ul className={RESPONSIVE_GRID.entity}>
    {accounts.map((account) => {
      const isSelf = account.id === currentAccountId;
      return (
        <li key={account.id} className="min-w-0">
          <article className="flex h-full min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 shadow-sm">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <h2 className="min-w-0 text-base">
                <NameCell account={account} isSelf={isSelf} />
              </h2>
              {canReset && !isSelf ? (
                <span className="-mr-2 -mt-2 shrink-0">
                  <ResetButton account={account} onReset={onReset} />
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <RoleBadge role={account.role} />
              <AccountMfaBadge account={account} />
            </div>
            <dl className="text-sm">
              <dt className="text-xs text-[var(--color-text-muted)]">{t('accounts.columns.codes')}</dt>
              <dd>
                <RecoveryCount account={account} />
              </dd>
            </dl>
          </article>
        </li>
      );
    })}
  </ul>
);
