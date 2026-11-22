import { t } from '@/shared/i18n';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableRowHeader } from '@/shared/ui';
import type { CpUser } from '../api/userSchema';
import { UserActions, UserIdentity, UserLastActive, UserMemberships, UserStatusBadge, type UserActionsProps } from './UserParts';

export interface UsersTableProps extends Omit<UserActionsProps, 'user'> {
  users: readonly CpUser[];
}

/** Tabla compacta (desde `xl`). El orden es el del servidor (por nombre); las acciones por fila son solo icono. */
export const UsersTable = ({ users, ...actions }: UsersTableProps) => (
  <Table aria-label={t('users.tableLabel')} density="compact" className="table-fixed">
    <colgroup>
      <col className="w-[26%]" />
      <col className="w-[13%]" />
      <col className="w-[30%]" />
      <col className="w-[18%]" />
      <col className="w-[13%]" />
    </colgroup>
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        <TableHead>{t('users.columns.name')}</TableHead>
        <TableHead>{t('users.columns.status')}</TableHead>
        <TableHead>{t('users.columns.memberships')}</TableHead>
        <TableHead>{t('users.columns.lastActive')}</TableHead>
        <TableHead className="text-right">
          <span className="sr-only">{t('users.columns.actions')}</span>
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {users.map((user) => (
        <TableRow key={user.id}>
          <TableRowHeader className="min-w-0">
            <UserIdentity user={user} />
          </TableRowHeader>
          <TableCell>
            <UserStatusBadge status={user.status} />
          </TableCell>
          <TableCell className="min-w-0">
            <UserMemberships user={user} />
          </TableCell>
          <TableCell className="text-xs">
            <UserLastActive user={user} />
          </TableCell>
          <TableCell>
            <UserActions user={user} {...actions} />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);
