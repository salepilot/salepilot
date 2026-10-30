import React, { useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Icon,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import type { TeamMemberViewModel } from '../api/mappers';
import type { InvitableRole, MemberAvailability } from '../api/team.constants';
import { RoleSelect } from './RoleSelect';
import { RemoveMemberDialog } from './RemoveMemberDialog';
import { ChangeRoleDialog } from './ChangeRoleDialog';
import { AgentAvailabilityToggle } from './AgentAvailabilityToggle';

/** La tabla aparece desde md; por debajo se muestran tarjetas. */
const DESKTOP_ONLY_CLASSES = 'hidden md:block';

interface MemberListProps {
  members: TeamMemberViewModel[];
  currentUserId?: string | undefined;
  /** Sin permiso de gestión, la lista es solo de lectura. */
  canManage: boolean;
  onUpdateRole: (id: string, role: InvitableRole) => void;
  onRemove: (id: string) => void;
  onUpdateAvailability: (id: string, availability: MemberAvailability) => void;
}

export const MemberList: React.FC<MemberListProps> = ({
  members,
  currentUserId,
  canManage,
  onUpdateRole,
  onRemove,
  onUpdateAvailability,
}) => {
  const { t } = useTranslation();
  const [memberToRemove, setMemberToRemove] = useState<TeamMemberViewModel | null>(null);
  const [roleChangePending, setRoleChangePending] = useState<{ member: TeamMemberViewModel; newRole: InvitableRole } | null>(null);

  const ownersCount = members.filter((m) => m.role === 'owner').length;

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
      isSelf={member.id === currentUserId || !canManage}
      isLastOwner={member.role === 'owner' && ownersCount <= 1}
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

      <Table density="compact" containerClassName={DESKTOP_ONLY_CLASSES}>
        <caption className="sr-only">{t('team.members.tableCaption')}</caption>
        <TableHeader>
          <TableRow>
            <TableHead>{t('team.members.colMember')}</TableHead>
            <TableHead>{t('team.members.colRole')}</TableHead>
            <TableHead>{t('team.members.colStatus')}</TableHead>
            <TableHead>{t('team.members.colAvailability')}</TableHead>
            <TableHead>{t('team.members.colJoined')}</TableHead>
            {canManage && <TableHead className="text-right">{t('team.members.colActions')}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.id}>
              <TableCell>{renderIdentity(member)}</TableCell>
              <TableCell>{renderRole(member)}</TableCell>
              <TableCell>{renderStatus(member)}</TableCell>
              <TableCell>{renderAvailability(member)}</TableCell>
              <TableCell className="text-xs text-[var(--color-text-muted)]">{formatDate(member.joinedAt)}</TableCell>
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

      <ul className="md:hidden space-y-3">
        {members.map((member) => (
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
                    <Icon name="UserX" size={14} className="mr-1" /> {t('team.members.remove')}
                  </Button>
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
};
