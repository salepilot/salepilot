import React, { useState } from 'react';
import { Mail, UserX } from 'lucide-react';
import { Button, Card, Badge, Avatar, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import type { TeamMemberViewModel } from '../api/mappers';
import type { InvitableRole, MemberAvailability } from '../api/team.constants';
import { RoleSelect } from './RoleSelect';
import { RemoveMemberDialog } from './RemoveMemberDialog';
import { ChangeRoleDialog } from './ChangeRoleDialog';
import { AgentAvailabilityToggle } from './AgentAvailabilityToggle';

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
          <Icon icon={Mail} size="xs" aria-hidden="true" className="shrink-0" />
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

      <div className="hidden md:block overflow-x-auto bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-hover)] text-xs font-semibold text-[var(--color-text)]">
              <th scope="col" className="py-3.5 px-4">{t('team.members.colMember')}</th>
              <th scope="col" className="py-3.5 px-4">{t('team.members.colRole')}</th>
              <th scope="col" className="py-3.5 px-4">{t('team.members.colStatus')}</th>
              <th scope="col" className="py-3.5 px-4">{t('team.members.colAvailability')}</th>
              <th scope="col" className="py-3.5 px-4">{t('team.members.colJoined')}</th>
              {canManage && <th scope="col" className="py-3.5 px-4 text-right">{t('team.members.colActions')}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)] text-sm">
            {members.map((member) => (
              <tr key={member.id}>
                <td className="py-3.5 px-4">{renderIdentity(member)}</td>
                <td className="py-3.5 px-4">{renderRole(member)}</td>
                <td className="py-3.5 px-4">{renderStatus(member)}</td>
                <td className="py-3.5 px-4">{renderAvailability(member)}</td>
                <td className="py-3.5 px-4 text-xs text-[var(--color-text-muted)]">{formatDate(member.joinedAt)}</td>
                {canManage && (
                  <td className="py-3.5 px-4 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMemberToRemove(member)}
                      className="text-[var(--color-danger)]"
                      aria-label={t('team.members.removeAria', { name: member.name })}
                    >
                      <Icon icon={UserX} size="sm" aria-hidden="true" />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
                    <Icon icon={UserX} size="xs" className="mr-1" aria-hidden="true" /> {t('team.members.remove')}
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
