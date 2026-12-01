import { Link, useLocation } from 'react-router-dom';
import { RESPONSIVE_GRID } from '@salepilot/ui';
import { formatDateTime, t } from '@/shared/i18n';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableRowHeader } from '@/shared/ui';
import type { User } from '../api/userSchema';
import { userPath } from '../lib/userPaths';
import { UserStatusBadge } from './UserStatusBadge';

const LINK =
  'inline-flex min-h-11 max-w-full items-center break-words rounded font-semibold text-[var(--color-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

/** Negocios de la persona: el primero y cuántos más. Los nombres completos están en la ficha. */
const tenantsSummary = (user: User): string => {
  const first = user.memberships[0];
  if (!first) return t('users.noMemberships');
  return user.memberships.length === 1 ? first.tenantName : t('users.tenantsMore', { name: first.tenantName, count: user.memberships.length - 1 });
};

const lastActive = (user: User): string => (user.lastActiveAt ? formatDateTime(user.lastActiveAt) : t('users.neverActive'));

export const UsersTable = ({ users }: { users: readonly User[] }) => {
  const location = useLocation();
  const from = `${location.pathname}${location.search}`;
  return (
    <Table aria-label={t('users.tableLabel')}>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[26%]">{t('users.columns.name')}</TableHead>
          <TableHead className="w-[22%]">{t('users.columns.email')}</TableHead>
          <TableHead className="w-[14%]">{t('users.columns.status')}</TableHead>
          <TableHead className="w-[24%]">{t('users.columns.tenants')}</TableHead>
          <TableHead>{t('users.columns.lastActive')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map((user) => (
          <TableRow key={user.id}>
            <TableRowHeader className="whitespace-normal break-words">
              <Link to={userPath(user.id)} state={{ from }} className={LINK}>
                {user.fullName === '' ? t('users.unnamed') : user.fullName}
              </Link>
            </TableRowHeader>
            <TableCell className="break-all text-[var(--color-text-muted)]">{user.emailMasked}</TableCell>
            <TableCell>
              <UserStatusBadge status={user.status} />
            </TableCell>
            <TableCell className="break-words">{tenantsSummary(user)}</TableCell>
            <TableCell className="text-xs text-[var(--color-text-muted)]">{lastActive(user)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};

export const UserCards = ({ users }: { users: readonly User[] }) => {
  const location = useLocation();
  const from = `${location.pathname}${location.search}`;
  return (
    <ul className={RESPONSIVE_GRID.entity}>
      {users.map((user) => (
        <li key={user.id} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
          <div className="flex items-start justify-between gap-2">
            <Link to={userPath(user.id)} state={{ from }} className={LINK}>
              {user.fullName === '' ? t('users.unnamed') : user.fullName}
            </Link>
            <UserStatusBadge status={user.status} />
          </div>
          <p className="break-all text-sm text-[var(--color-text-muted)]">{user.emailMasked}</p>
          <p className="break-words text-sm text-[var(--color-text)]">{tenantsSummary(user)}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{t('users.columns.lastActive')}: {lastActive(user)}</p>
        </li>
      ))}
    </ul>
  );
};
