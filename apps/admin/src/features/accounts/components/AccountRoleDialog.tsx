import { useCallback, useState } from 'react';
import { Button, FormField, Icon } from '@salepilot/ui';
import { CP_PERMISSIONS, CP_ROLES, NON_GRANTABLE_PERMISSIONS, ROLE_PERMISSIONS, cpRoleSchema, type CpPermission, type CpRole } from '@salepilot/auth-rbac';
import type { CpAccount } from '@/shared/api';
import { ApiError } from '@/shared/api';
import { useMutation } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { Dialog, ErrorState, SELECT_CLASSES } from '@/shared/ui';
import { setAccountRole } from '../api/accountsApi';

/** Permisos que se pueden conceder de forma individual: los que el rol no trae y no están en la lista de no concedibles. */
const grantableFor = (role: CpRole): CpPermission[] =>
  CP_PERMISSIONS.filter((permission) => !NON_GRANTABLE_PERMISSIONS.includes(permission) && !ROLE_PERMISSIONS[role].includes(permission));

const extrasOf = (account: CpAccount): CpPermission[] => account.permissions.filter((permission) => !ROLE_PERMISSIONS[account.role].includes(permission));

interface Input {
  role: CpRole;
  extraPermissions: CpPermission[];
}

const messageOf = (error: unknown): string | null => {
  if (!(error instanceof ApiError)) return null;
  if (error.code === 'last_super_admin') return t('accounts.dialog.lastSuperAdmin');
  if (error.status === 403) return t('accounts.dialog.selfOrForbidden');
  return null;
};

const RoleForm = ({ account, onClose, onDone }: { account: CpAccount; onClose: () => void; onDone: (account: CpAccount) => void }) => {
  const [role, setRole] = useState<CpRole>(account.role);
  const [extras, setExtras] = useState<CpPermission[]>(extrasOf(account));
  const run = useCallback((input: Input, key: string) => setAccountRole(account.id, input, key), [account.id]);
  const mutation = useMutation(run, onDone);
  const grantable = grantableFor(role);
  // Al cambiar de rol se descartan los extras que el rol nuevo ya trae o que no se pueden conceder.
  const effectiveExtras = extras.filter((permission) => grantable.includes(permission));
  const unchanged = role === account.role && effectiveExtras.length === extrasOf(account).length && effectiveExtras.every((permission) => extrasOf(account).includes(permission));
  const specific = messageOf(mutation.error);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!unchanged) mutation.submit({ role, extraPermissions: effectiveExtras });
      }}
    >
      <FormField label={t('accounts.dialog.role')} hint={t('accounts.dialog.roleHint')}>
        <select
          className={SELECT_CLASSES}
          value={role}
          disabled={mutation.isPending}
          onChange={(event) => {
            const parsed = cpRoleSchema.safeParse(event.target.value);
            if (parsed.success) setRole(parsed.data);
          }}
        >
          {CP_ROLES.map((option) => (
            <option key={option} value={option}>
              {t(`roles.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
      <fieldset className="flex flex-col gap-1" disabled={mutation.isPending}>
        <legend className="mb-1 text-sm font-semibold">{t('accounts.dialog.extras')}</legend>
        <p className="mb-1 text-xs text-[var(--color-text-muted)]">{t('accounts.dialog.extrasHint')}</p>
        {grantable.length === 0 ? <p className="text-sm text-[var(--color-text-muted)]">{t('accounts.dialog.noExtras')}</p> : null}
        {grantable.map((permission) => (
          <label key={permission} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 text-sm">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
              checked={effectiveExtras.includes(permission)}
              onChange={(event) => setExtras(event.target.checked ? [...effectiveExtras, permission] : effectiveExtras.filter((item) => item !== permission))}
            />
            <span className="break-all font-mono text-xs">{permission}</span>
          </label>
        ))}
      </fieldset>
      <p className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
        <Icon name="LogOut" size="sm" className="mt-0.5 shrink-0" />
        {t('accounts.dialog.sessionsWarning')}
      </p>
      {specific !== null ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--color-danger-text)]/30 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-text)]">
          <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
          {specific}
        </p>
      ) : mutation.error !== null ? (
        <ErrorState error={mutation.error} title={t('accounts.dialog.errorTitle')} onRetry={() => mutation.submit({ role, extraPermissions: effectiveExtras })} />
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="danger" disabled={unchanged || mutation.isPending} isLoading={mutation.isPending}>
          <Icon name="ShieldCheck" size="sm" />
          {mutation.isPending ? t('reason.submitting') : t('accounts.dialog.confirm')}
        </Button>
      </div>
    </form>
  );
};

/** Cambiar el rol de una cuenta es crítico: no se cierra por Escape ni por clic fuera y cierra las sesiones de esa cuenta. */
export const AccountRoleDialog = ({ account, onClose, onDone }: { account: CpAccount | null; onClose: () => void; onDone: (account: CpAccount) => void }) => (
  <Dialog open={account !== null} onClose={onClose} dismissible={false} title={t('accounts.dialog.title')} description={t('accounts.dialog.description', { name: account?.fullName ?? '' })}>
    {account !== null ? <RoleForm key={account.id} account={account} onClose={onClose} onDone={onDone} /> : null}
  </Dialog>
);
