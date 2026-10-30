import React, { useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Icon,
  IconButton,
  SortableTableHead,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import { useMediaQuery, useTableSort } from '@/shared/hooks';
import { DESKTOP_NAV_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import type { TeamMemberViewModel } from '../api/mappers';
import { ROLE_LABEL, type InvitableRole, type MemberAvailability } from '../api/team.constants';
import { RoleSelect } from './RoleSelect';
import { RemoveMemberDialog } from './RemoveMemberDialog';
import { ChangeRoleDialog } from './ChangeRoleDialog';
import { AgentAvailabilityToggle } from './AgentAvailabilityToggle';

interface MemberListProps {
  members: TeamMemberViewModel[];
  currentUserId?: string | undefined;
  /** Sin permiso de gestión, la lista es solo de lectura. */
  canManage: boolean;
  /** Integrante cuyo cambio de disponibilidad está en curso. */
  pendingAvailabilityId?: string | undefined;
  onUpdateRole: (id: string, role: InvitableRole) => void;
  onRemove: (id: string) => void;
  onUpdateAvailability: (id: string, availability: MemberAvailability) => void;
}

/** Claves de orden (identificadores, no texto visible). */
const SORT_KEYS = { member: 'member', role: 'role', status: 'status', joined: 'joined' } as const;

export const MemberList: React.FC<MemberListProps> = ({
  members,
  currentUserId,
  canManage,
  pendingAvailabilityId,
  onUpdateRole,
  onRemove,
  onUpdateAvailability,
}) => {
  const { t } = useTranslation();
  const isTableAvailable = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);
  const { toggleSort, ariaSort, sortRows } = useTableSort();
  const [memberToRemove, setMemberToRemove] = useState<TeamMemberViewModel | null>(null);
  const [roleChangePending, setRoleChangePending] = useState<{ member: TeamMemberViewModel; newRole: InvitableRole } | null>(null);

  const ownersCount = members.filter((m) => m.role === 'owner').length;

  // Se ordena lo cargado; el orden del servidor llegará cuando el contrato exponga `sort`.
  const sortedMembers = sortRows(members, {
    [SORT_KEYS.member]: (member) => member.name,
    [SORT_KEYS.role]: (member) => t(ROLE_LABEL[member.role]),
    [SORT_KEYS.status]: (member) => t(member.status === 'active' ? 'team.members.statusActive' : 'team.members.statusDisabled'),
    [SORT_KEYS.joined]: (member) => member.joinedAt,
  });

  const renderIdentity = (member: TeamMemberViewModel) => (
    <div className="flex items-center gap-3 min-w-0">
      <Avatar name={member.name} size="md" />
      <div className="min-w-0">
        <div className="font-semibold text-[var(--color-text)] flex items-center gap-1.5 text-sm">
          <span className="truncate">{member.name}</span>
          {member.id === currentUserId && (
            <Badge variant="primary" className="text-[11px]">
              {t('team.members.you')}
            </Badge>
          )}
        </div>
        <p className="text-xs text-[var(--color-text-muted)] flex items-center gap-1 mt-0.5 min-w-0">
          <Icon name="Mail" size={12} className="shrink-0" />
          <span className="truncate">{member.email}</span>
        </p>
      </div>
    </div>
  );

  const renderRole = (member: TeamMemberViewModel) => (
    <RoleSelect
      memberName={member.name}
      currentRole={member.role}
      isSelf={member.id === currentUserId}
      isLastOwner={member.role === 'owner' && ownersCount <= 1}
      readOnly={!canManage}
      onChangeRole={(newRole) => setRoleChangePending({ member, newRole })}
    />
  );

  const renderStatus = (member: TeamMemberViewModel) => (
    <Badge variant={member.status === 'active' ? 'success' : 'neutral'}>
      {member.status === 'active' ? t('team.members.statusActive') : t('team.members.statusDisabled')}
    </Badge>
  );

  const renderAvailability = (member: TeamMemberViewModel) => (
    <AgentAvailabilityToggle
      memberName={member.name}
      currentAvailability={member.availability}
      disabled={!canManage && member.id !== currentUserId}
      isUpdating={pendingAvailabilityId === member.id}
      onToggle={(status) => onUpdateAvailability(member.id, status)}
    />
  );

  return (
    <div className="space-y-4">
      {memberToRemove && (
        <RemoveMemberDialog
          isOpen
          member={memberToRemove}
          isLastOwner={memberToRemove.role === 'owner' && ownersCount <= 1}
          isSelf={memberToRemove.id === currentUserId}
          isOwner={memberToRemove.role === 'owner'}
          onClose={() => setMemberToRemove(null)}
          onConfirm={() => {
            onRemove(memberToRemove.id);
            setMemberToRemove(null);
          }}
        />
      )}

      {roleChangePending && (
        <ChangeRoleDialog
          isOpen
          member={roleChangePending.member}
          newRole={roleChangePending.newRole}
          onClose={() => setRoleChangePending(null)}
          onConfirm={() => {
            onUpdateRole(roleChangePending.member.id, roleChangePending.newRole);
            setRoleChangePending(null);
          }}
        />
      )}

      {isTableAvailable ? (
        <Table density="compact">
          <caption className="sr-only">{t('team.members.tableCaption')}</caption>
          <TableHeader>
            <TableRow>
              <SortableTableHead sort={ariaSort(SORT_KEYS.member)} onToggle={() => toggleSort(SORT_KEYS.member)}>
                {t('team.members.colMember')}
              </SortableTableHead>
              <SortableTableHead sort={ariaSort(SORT_KEYS.role)} onToggle={() => toggleSort(SORT_KEYS.role)}>
                {t('team.members.colRole')}
              </SortableTableHead>
              <SortableTableHead sort={ariaSort(SORT_KEYS.status)} onToggle={() => toggleSort(SORT_KEYS.status)}>
                {t('team.members.colStatus')}
              </SortableTableHead>
              <TableHead>{t('team.members.colAvailability')}</TableHead>
              <SortableTableHead
                sort={ariaSort(SORT_KEYS.joined)}
                onToggle={() => toggleSort(SORT_KEYS.joined)}
                className="hidden xl:table-cell"
              >
                {t('team.members.colJoined')}
              </SortableTableHead>
              {canManage && <TableHead className="text-right">{t('team.members.colActions')}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedMembers.map((member) => (
              <TableRow key={member.id}>
                <TableCell>{renderIdentity(member)}</TableCell>
                <TableCell>{renderRole(member)}</TableCell>
                <TableCell>{renderStatus(member)}</TableCell>
                <TableCell>{renderAvailability(member)}</TableCell>
                <TableCell className="hidden xl:table-cell text-xs text-[var(--color-text-muted)] whitespace-nowrap">{formatDate(member.joinedAt)}</TableCell>
                {canManage && (
                  <TableCell className="text-right">
                    <IconButton
                      variant="ghost"
                      onClick={() => setMemberToRemove(member)}
                      className="text-[var(--color-danger)]"
                      aria-label={t('team.members.removeAria', { name: member.name })}
                      title={t('team.members.removeAria', { name: member.name })}
                    >
                      <Icon name="UserX" size={16} />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <ul className="space-y-3">
          {sortedMembers.map((member) => (
            <li key={member.id}>
              <Card className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  {renderIdentity(member)}
                  {renderStatus(member)}
                </div>
                <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--color-text-muted)]">{t('team.members.colRole')}</span>
                  {renderRole(member)}
                </div>
                <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--color-text-muted)]">{t('team.members.colAvailability')}</span>
                  {renderAvailability(member)}
                </div>
                {canManage && (
                  <div className="pt-2 border-t border-[var(--color-border)] flex justify-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMemberToRemove(member)}
                      className="text-[var(--color-danger)]"
                      aria-label={t('team.members.removeAria', { name: member.name })}
                    >
                      <Icon name="UserX" size={14} />
                      <span>{t('team.members.remove')}</span>
                    </Button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
