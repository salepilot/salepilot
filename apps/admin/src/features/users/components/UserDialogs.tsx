import { useCallback, useState } from 'react';
import { Button, FormField, Icon, Input } from '@salepilot/ui';
import { ApiError } from '@/shared/api';
import { useMutation, type MutationState } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { Dialog, ErrorState, ReasonDialog, SELECT_CLASSES } from '@/shared/ui';
import {
  changeUserRole,
  inviteUser,
  resetUserAccess,
  startImpersonation,
} from '../api/usersApi';
import { TENANT_ROLES, type Impersonation, type TenantOption, type TenantRole, type User } from '../api/userSchema';

/** Modos de suplantación (identificadores del contrato, no texto visible). */
const MODE_READ_ONLY = 'read_only';
const MODE_READ_WRITE = 'read_write';

/** El servidor no admite invitar como propietario; el selector de invitación lo omite. */
const INVITABLE_ROLES = TENANT_ROLES.filter((role) => role !== 'owner');

const isRole = (value: string): value is TenantRole => TENANT_ROLES.some((role) => role === value);

/* ───────────────────────── Cambiar rol ───────────────────────── */

export interface RoleDialogProps {
  user: User;
  open: boolean;
  onClose: () => void;
  onDone: (user: User) => void;
}

export const RoleDialog = ({ user, open, onClose, onDone }: RoleDialogProps) => {
  const first = user.memberships[0];
  const [tenantId, setTenantId] = useState(first?.tenantId ?? '');
  const current = user.memberships.find((membership) => membership.tenantId === tenantId);
  const [role, setRole] = useState<TenantRole>(current?.role === 'owner' ? 'admin' : (current?.role ?? 'agent'));
  // Todo lo que se envía es la entrada de la mutación: si se edita el rol o el negocio tras un fallo, el intento lleva otra clave.
  const run = useCallback((input: { reason: string; tenantId: string; role: TenantRole }, key: string) => changeUserRole(user.id, input, key), [user.id]);
  const base = useMutation(run, onDone);
  const mutation: MutationState<string> = { ...base, submit: (reason) => base.submit({ reason, tenantId, role }) };
  const unchanged = current?.role === role;

  return (
    <ReasonDialog
      open={open}
      onClose={onClose}
      critical
      title={t('users.detail.role.title')}
      description={t('users.detail.role.description', { name: user.fullName === '' ? t('users.unnamed') : user.fullName })}
      confirmLabel={t('users.detail.role.confirm')}
      confirmIcon="UserCog"
      extraValid={tenantId !== '' && !unchanged}
      mutation={mutation}
    >
      <FormField label={t('users.detail.role.tenant')}>
        <select className={SELECT_CLASSES} value={tenantId} onChange={(event) => setTenantId(event.target.value)} disabled={mutation.isPending}>
          {user.memberships.map((membership) => (
            <option key={membership.tenantId} value={membership.tenantId}>
              {t('users.detail.membershipOption', { tenant: membership.tenantName, role: t(`users.roles.${membership.role}`) })}
            </option>
          ))}
        </select>
      </FormField>
      <FormField
        label={t('users.detail.role.newRole')}
        hint={t('users.detail.role.hint')}
        error={unchanged ? t('users.detail.role.unchanged') : undefined}
      >
        <select
          className={SELECT_CLASSES}
          value={role}
          onChange={(event) => {
            if (isRole(event.target.value)) setRole(event.target.value);
          }}
          disabled={mutation.isPending}
        >
          {TENANT_ROLES.map((option) => (
            <option key={option} value={option}>
              {t(`users.roles.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
    </ReasonDialog>
  );
};

/* ───────────────────────── Restablecer acceso ───────────────────────── */

export interface ResetDialogProps {
  user: User;
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}

export const ResetAccessDialog = ({ user, open, onClose, onDone }: ResetDialogProps) => {
  const run = useCallback((reason: string, key: string) => resetUserAccess(user.id, reason, key), [user.id]);
  const mutation = useMutation(run, onDone);
  return (
    <ReasonDialog
      open={open}
      onClose={onClose}
      critical
      title={t('users.detail.reset.title')}
      description={t('users.detail.reset.description', { name: user.fullName === '' ? t('users.unnamed') : user.fullName })}
      confirmLabel={t('users.detail.reset.confirm')}
      confirmIcon="KeyRound"
      mutation={mutation}
    >
      <ul className="flex flex-col gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-sm text-[var(--color-text-muted)]">
        <li className="flex gap-2">
          <Icon name="LogOut" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('users.detail.reset.consequenceSessions')}</span>
        </li>
        <li className="flex gap-2">
          <Icon name="ShieldCheck" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('users.detail.reset.consequenceNoPassword')}</span>
        </li>
      </ul>
    </ReasonDialog>
  );
};

/* ───────────────────────── Suplantar ───────────────────────── */

export interface ImpersonateDialogProps {
  user: User;
  open: boolean;
  /** Solo SUPER_ADMIN puede pedir escritura; el servidor lo vuelve a comprobar. */
  canWrite: boolean;
  onClose: () => void;
  onDone: (impersonation: Impersonation) => void;
}

export const ImpersonateDialog = ({ user, open, canWrite, onClose, onDone }: ImpersonateDialogProps) => {
  const active = user.memberships;
  const [tenantId, setTenantId] = useState(active[0]?.tenantId ?? '');
  const [mode, setMode] = useState<'read_only' | 'read_write'>('read_only');
  const run = useCallback(
    (input: { reason: string; tenantId: string; mode: 'read_only' | 'read_write' }, key: string) => startImpersonation({ userId: user.id, ...input }, key),
    [user.id],
  );
  const base = useMutation(run, onDone);
  const mutation: MutationState<string> = { ...base, submit: (reason) => base.submit({ reason, tenantId, mode }) };
  return (
    <ReasonDialog
      open={open}
      onClose={onClose}
      critical
      title={t('users.detail.impersonate.title')}
      description={t('users.detail.impersonate.description', { name: user.fullName === '' ? t('users.unnamed') : user.fullName })}
      confirmLabel={t('users.detail.impersonate.confirm')}
      confirmIcon="Eye"
      extraValid={tenantId !== ''}
      mutation={mutation}
    >
      <FormField label={t('users.detail.impersonate.tenant')}>
        <select className={SELECT_CLASSES} value={tenantId} onChange={(event) => setTenantId(event.target.value)} disabled={mutation.isPending}>
          {active.map((membership) => (
            <option key={membership.tenantId} value={membership.tenantId}>
              {membership.tenantName}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('users.detail.impersonate.mode')} hint={t('users.detail.impersonate.modeHint')}>
        <select
          className={SELECT_CLASSES}
          value={mode}
          onChange={(event) => setMode(event.target.value === MODE_READ_WRITE ? MODE_READ_WRITE : MODE_READ_ONLY)}
          disabled={mutation.isPending}
        >
          <option value={MODE_READ_ONLY}>{t('impersonation.modeOption.read_only')}</option>
          {canWrite ? <option value={MODE_READ_WRITE}>{t('impersonation.modeOption.read_write')}</option> : null}
        </select>
      </FormField>
      <p className="rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
        {t('users.detail.impersonate.warning')}
      </p>
    </ReasonDialog>
  );
};

/* ───────────────────────── Invitar ───────────────────────── */

export interface InviteDialogProps {
  open: boolean;
  tenants: readonly TenantOption[] | null;
  tenantsError: unknown;
  onRetryTenants: () => void;
  onClose: () => void;
  onDone: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface InviteInput {
  tenantId: string;
  email: string;
  role: TenantRole;
}

/** Códigos con los que el servidor rechaza una invitación y su texto propio (nunca el mensaje crudo). */
const inviteMessageOf = (error: unknown): string | null => {
  if (!(error instanceof ApiError)) return null;
  if (error.code === 'already_member') return t('users.invite.alreadyMember');
  if (error.code === 'invitation_pending') return t('users.invite.pending');
  return null;
};

const InviteForm = ({ tenants, tenantsError, onRetryTenants, onClose, mutation }: Pick<InviteDialogProps, 'tenants' | 'tenantsError' | 'onRetryTenants' | 'onClose'> & { mutation: MutationState<InviteInput> }) => {
  const [tenantId, setTenantId] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TenantRole>('agent');
  const cleanEmail = email.trim().toLowerCase();
  const emailError = cleanEmail !== '' && !EMAIL_PATTERN.test(cleanEmail) ? t('users.invite.emailInvalid') : undefined;
  const valid = tenantId !== '' && cleanEmail !== '' && emailError === undefined;
  const specific = inviteMessageOf(mutation.error);

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) mutation.submit({ tenantId, email: cleanEmail, role });
      }}
    >
      {tenantsError !== null ? (
        <ErrorState error={tenantsError} title={t('users.invite.tenantsErrorTitle')} onRetry={onRetryTenants} />
      ) : (
        <FormField label={t('users.invite.tenant')} required>
          <select className={SELECT_CLASSES} value={tenantId} onChange={(event) => setTenantId(event.target.value)} disabled={mutation.isPending || tenants === null}>
            <option value="">{tenants === null ? t('common.loading') : t('users.invite.chooseTenant')}</option>
            {(tenants ?? []).map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.name}
              </option>
            ))}
          </select>
        </FormField>
      )}
      <FormField label={t('users.invite.email')} hint={t('users.invite.emailHint')} error={emailError} required>
        <Input type="email" value={email} maxLength={254} autoComplete="off" disabled={mutation.isPending} onChange={(event) => setEmail(event.target.value)} />
      </FormField>
      <FormField label={t('users.invite.role')} hint={t('users.invite.roleHint')}>
        <select
          className={SELECT_CLASSES}
          value={role}
          onChange={(event) => {
            if (isRole(event.target.value)) setRole(event.target.value);
          }}
          disabled={mutation.isPending}
        >
          {INVITABLE_ROLES.map((option) => (
            <option key={option} value={option}>
              {t(`users.roles.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
      {specific !== null ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
          {specific}
        </p>
      ) : mutation.error !== null ? (
        <ErrorState error={mutation.error} title={t('users.invite.errorTitle')} onRetry={() => valid && mutation.submit({ tenantId, email: cleanEmail, role })} />
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={!valid || mutation.isPending} isLoading={mutation.isPending}>
          <Icon name="Send" size="sm" />
          {mutation.isPending ? t('reason.submitting') : t('users.invite.confirm')}
        </Button>
      </div>
    </form>
  );
};

export const InviteDialog = ({ open, tenants, tenantsError, onRetryTenants, onClose, onDone }: InviteDialogProps) => {
  const run = useCallback((input: InviteInput, key: string) => inviteUser(input, key), []);
  const mutation = useMutation(run, onDone);
  return (
    <Dialog open={open} onClose={onClose} title={t('users.invite.title')} description={t('users.invite.description')}>
      {open ? <InviteForm tenants={tenants} tenantsError={tenantsError} onRetryTenants={onRetryTenants} onClose={onClose} mutation={mutation} /> : null}
    </Dialog>
  );
};
