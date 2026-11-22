import { RESPONSIVE_GRID } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { CpUser } from '../api/userSchema';
import { UserActions, UserIdentity, UserLastActive, UserMemberships, UserStatusBadge, type UserActionsProps } from './UserParts';

export interface UserCardsProps extends Omit<UserActionsProps, 'user'> {
  users: readonly CpUser[];
}

/** Tarjetas (hasta `lg`; en `xl` las reemplaza la tabla: una sola vista montada). Rejilla `entity` (1→2→3→4). */
export const UserCards = ({ users, ...actions }: UserCardsProps) => (
  <ul className={RESPONSIVE_GRID.entity} aria-label={t('users.tableLabel')}>
    {users.map((user) => (
      <li key={user.id} className="min-w-0">
        <article className="flex h-full min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 shadow-sm">
          <div className="flex min-w-0 items-start justify-between gap-2">
            <div className="min-w-0">
              <UserIdentity user={user} />
            </div>
            <UserActions user={user} {...actions} />
          </div>
          <div>
            <UserStatusBadge status={user.status} />
          </div>
          <dl className="grid grid-cols-1 gap-2 text-sm">
            <div className="min-w-0">
              <dt className="text-xs text-[var(--color-text-muted)]">{t('users.columns.memberships')}</dt>
              <dd>
                <UserMemberships user={user} />
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs text-[var(--color-text-muted)]">{t('users.columns.lastActive')}</dt>
              <dd>
                <UserLastActive user={user} />
              </dd>
            </div>
          </dl>
        </article>
      </li>
    ))}
  </ul>
);
