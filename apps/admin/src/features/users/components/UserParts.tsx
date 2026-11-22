import { Icon, IconButton, type IconName } from '@salepilot/ui';
import { formatDateTime, t } from '@/shared/i18n';
import type { CpUser } from '../api/userSchema';
import { MEMBERSHIPS_VISIBLE, type UserStatus } from '../lib/users.constants';

const STATUS_STYLES: Record<UserStatus, { icon: IconName; classes: string }> = {
  active: { icon: 'CircleCheck', classes: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' },
  invited: { icon: 'Mail', classes: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]' },
  suspended: { icon: 'Ban', classes: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]' },
};

/** Estado de la persona: icono + texto, nunca solo color. */
export const UserStatusBadge = ({ status }: { status: UserStatus }) => {
  const style = STATUS_STYLES[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${style.classes}`}>
      <Icon name={style.icon} size="xs" />
      <span className="sr-only">{t('users.status.label')}: </span>
      {t(`users.status.${status}`)}
    </span>
  );
};

/** Nombre y correo enmascarado (sin botón de revelar: el contrato nunca entrega el correo completo). */
export const UserIdentity = ({ user }: { user: CpUser }) => (
  <>
    <span className="block truncate font-semibold text-[var(--color-text)]" title={user.fullName}>
      {user.fullName}
    </span>
    <span className="block truncate text-xs text-[var(--color-text-muted)]" title={t('users.emailMasked', { value: user.emailMasked })}>
      {user.emailMasked}
    </span>
  </>
);

/** Negocios y roles de la persona; con muchos, resume con «+N». */
export const UserMemberships = ({ user }: { user: CpUser }) => {
  if (user.memberships.length === 0) return <span className="text-sm text-[var(--color-text-muted)]">{t('users.noMemberships')}</span>;
  const visible = user.memberships.slice(0, MEMBERSHIPS_VISIBLE);
  const hidden = user.memberships.length - visible.length;
  return (
    <ul className="flex min-w-0 flex-col gap-0.5 text-sm">
      {visible.map((membership) => (
        <li key={membership.tenantId} className="min-w-0 truncate" title={t('users.membershipOption', { tenant: membership.tenantName, role: t(`users.tenant.${membership.role}`) })}>
          <span className="font-medium">{membership.tenantName}</span>
          <span className="text-[var(--color-text-muted)]"> {t('users.membershipRole', { role: t(`users.tenant.${membership.role}`) })}</span>
        </li>
      ))}
      {hidden > 0 ? <li className="text-xs text-[var(--color-text-muted)]">+{hidden}</li> : null}
    </ul>
  );
};

export const UserLastActive = ({ user }: { user: CpUser }) =>
  user.lastActiveAt ? <time dateTime={user.lastActiveAt}>{formatDateTime(user.lastActiveAt)}</time> : <span className="text-[var(--color-text-muted)]">{t('users.neverActive')}</span>;

export interface UserActionsProps {
  user: CpUser;
  canChangeRole: boolean;
  canReset: boolean;
  onChangeRole: (user: CpUser) => void;
  onReset: (user: CpUser) => void;
}

/** Acciones por fila: solo icono (44×44) con etiqueta accesible; solo existen con el permiso. */
export const UserActions = ({ user, canChangeRole, canReset, onChangeRole, onReset }: UserActionsProps) => (
  <div className="flex items-center justify-end gap-1">
    {canChangeRole && user.memberships.length > 0 ? (
      <IconButton aria-label={t('users.roleChange', { name: user.fullName })} variant="ghost" icon={<Icon name="Pencil" size="sm" />} onClick={() => onChangeRole(user)} />
    ) : null}
    {canReset ? <IconButton aria-label={t('users.resetAccess', { name: user.fullName })} variant="ghost" icon={<Icon name="KeyRound" size="sm" />} onClick={() => onReset(user)} /> : null}
  </div>
);
