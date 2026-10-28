import React, { useState } from 'react';
import { Mail, UserX, Clock } from 'lucide-react';
import { Button, Card, Badge, Avatar } from '@/shared/ui';
import type { TeamMemberViewModel } from '../api/mappers';
import { RoleSelect } from './RoleSelect';
import { RemoveMemberDialog } from './RemoveMemberDialog';
import { ChangeRoleDialog } from './ChangeRoleDialog';
import { AgentAvailabilityToggle } from './AgentAvailabilityToggle';

interface MemberListProps {
  members: TeamMemberViewModel[];
  currentUserId?: string;
  onUpdateRole: (id: string, role: 'owner' | 'admin' | 'agent' | 'viewer') => void;
  onRemove: (id: string) => void;
  onUpdateAvailability?: (id: string, availability: 'available' | 'busy' | 'offline') => void;
}

export const MemberList: React.FC<MemberListProps> = ({
  members,
  currentUserId,
  onUpdateRole,
  onRemove,
  onUpdateAvailability,
}) => {
  const [memberToRemove, setMemberToRemove] = useState<TeamMemberViewModel | null>(null);
  const [roleChangePending, setRoleChangePending] = useState<{
    member: TeamMemberViewModel;
    newRole: 'owner' | 'admin' | 'agent' | 'viewer';
  } | null>(null);

  const ownersCount = members.filter((m) => m.role === 'owner').length;

  return (
    <div className="space-y-4">
      {memberToRemove && (
        <RemoveMemberDialog
          isOpen={!!memberToRemove}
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
          isOpen={!!roleChangePending}
          member={roleChangePending.member}
          newRole={roleChangePending.newRole}
          onClose={() => setRoleChangePending(null)}
          onConfirm={() => {
            onUpdateRole(roleChangePending.member.id, roleChangePending.newRole);
            setRoleChangePending(null);
          }}
        />
      )}

      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto bg-[var(--color-surface)] rounded-xl border border-[var(--color-border)] shadow-xs">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)]/50 text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              <th scope="col" className="py-3.5 px-4">Colaborador</th>
              <th scope="col" className="py-3.5 px-4">Rol</th>
              <th scope="col" className="py-3.5 px-4">Estado</th>
              <th scope="col" className="py-3.5 px-4">Disponibilidad</th>
              <th scope="col" className="py-3.5 px-4">Último Acceso</th>
              <th scope="col" className="py-3.5 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-sm">
            {members.map((member) => {
              const isSelf = member.id === currentUserId;
              const isLastOwner = member.role === 'owner' && ownersCount <= 1;

              return (
                <tr key={member.id} className="hover:bg-[var(--color-surface-subtle)]/50 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={member.name} src={member.avatarUrl} size="md" />
                      <div>
                        <div className="font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                          {member.name}
                          {isSelf && (
                            <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-medium">
                              Tú
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--color-text-muted)] flex items-center gap-1 mt-0.5">
                          <Mail size={12} /> {member.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <RoleSelect
                      currentRole={member.role}
                      isSelf={isSelf}
                      isLastOwner={isLastOwner}
                      onChangeRole={(newRole) => setRoleChangePending({ member, newRole })}
                    />
                  </td>

                  <td className="py-3.5 px-4">
                    <Badge variant={member.status === 'active' ? 'success' : 'neutral'}>
                      {member.status === 'active' ? 'Activo' : 'Suspendido'}
                    </Badge>
                  </td>

                  <td className="py-3.5 px-4">
                    <AgentAvailabilityToggle
                      memberId={member.id}
                      currentAvailability={member.availability || 'available'}
                      onToggle={(status) => onUpdateAvailability?.(member.id, status)}
                    />
                  </td>

                  <td className="py-3.5 px-4 text-xs text-[var(--color-text-muted)]">
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      {member.lastActiveAt
                        ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short' }).format(
                            member.lastActiveAt
                          )
                        : 'Nunca'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setMemberToRemove(member)}
                      className="text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)] hover:text-red-700"
                      title="Eliminar miembro"
                    >
                      <UserX size={16} />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View (360px viewport support) */}
      <div className="md:hidden space-y-3">
        {members.map((member) => {
          const isSelf = member.id === currentUserId;
          const isLastOwner = member.role === 'owner' && ownersCount <= 1;

          return (
            <Card key={member.id} className="p-4 space-y-3 border-[var(--color-border)] shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={member.name} src={member.avatarUrl} size="md" />
                  <div>
                    <h3 className="font-bold text-[var(--color-text)] text-sm flex items-center gap-1.5">
                      {member.name}
                      {isSelf && (
                        <span className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-medium">
                          Tú
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-[var(--color-text-muted)] truncate">{member.email}</p>
                  </div>
                </div>

                <Badge variant={member.status === 'active' ? 'success' : 'neutral'} className="text-[11px]">
                  {member.status === 'active' ? 'Activo' : 'Suspendido'}
                </Badge>
              </div>

              <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--color-text-muted)]">Rol:</span>
                <RoleSelect
                  currentRole={member.role}
                  isSelf={isSelf}
                  isLastOwner={isLastOwner}
                  onChangeRole={(newRole) => setRoleChangePending({ member, newRole })}
                />
              </div>

              <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--color-text-muted)]">Disponibilidad:</span>
                <AgentAvailabilityToggle
                  memberId={member.id}
                  currentAvailability={member.availability || 'available'}
                  onToggle={(status) => onUpdateAvailability?.(member.id, status)}
                />
              </div>

              <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between">
                <span className="text-xs text-[var(--color-text-subtle)] flex items-center gap-1">
                  <Clock size={11} />
                  {member.lastActiveAt ? member.lastActiveAt.toLocaleDateString() : 'Sin actividad'}
                </span>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMemberToRemove(member)}
                  className="text-[var(--color-danger)] text-xs py-1 px-2 h-auto"
                >
                  <UserX size={14} className="mr-1" /> Eliminar
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
