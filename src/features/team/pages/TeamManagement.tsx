import { useState } from 'react';
import { UserPlus, ShieldAlert } from 'lucide-react';
import { Button, Badge, Skeleton, ErrorState, EmptyState } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/features/auth/model/permissions';
import {
  useTeamMembers,
  useTeamInvitations,
  useInviteTeamMember,
  useUpdateMemberRole,
  useUpdateMemberAvailability,
  useRemoveMember,
  useResendInvitation,
  useRevokeInvitation,
} from '../api/useTeam';
import {
  MemberList,
  InvitationList,
  InviteMemberDialog,
  PermissionsMatrix,
} from '../components';

export const TeamManagement = () => {
  const { user } = useRBAC();
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  const { data: members = [], isLoading: isLoadingMembers, error: membersError, refetch: refetchMembers } = useTeamMembers();
  const { data: invitations = [], refetch: refetchInvitations } = useTeamInvitations();

  const inviteMutation = useInviteTeamMember();
  const updateRoleMutation = useUpdateMemberRole();
  const updateAvailabilityMutation = useUpdateMemberAvailability();
  const removeMemberMutation = useRemoveMember();
  const resendInvitationMutation = useResendInvitation();
  const revokeInvitationMutation = useRevokeInvitation();

  const handleInvite = async (data: { email: string; role: 'admin' | 'agent' | 'viewer' }) => {
    try {
      await inviteMutation.mutateAsync(data);
      refetchInvitations();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateRole = async (id: string, role: 'owner' | 'admin' | 'agent' | 'viewer') => {
    try {
      if (role === 'owner') return;
      await updateRoleMutation.mutateAsync({ id, role });
      refetchMembers();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateAvailability = async (id: string, availability: 'available' | 'busy' | 'offline') => {
    try {
      await updateAvailabilityMutation.mutateAsync({ id, availability });
      refetchMembers();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemoveMember = async (id: string) => {
    try {
      await removeMemberMutation.mutateAsync(id);
      refetchMembers();
    } catch (err) {
      console.error(err);
    }
  };

  const handleResendInvitation = async (id: string) => {
    try {
      await resendInvitationMutation.mutateAsync(id);
      refetchInvitations();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRevokeInvitation = async (id: string) => {
    try {
      await revokeInvitationMutation.mutateAsync(id);
      refetchInvitations();
    } catch (err) {
      console.error(err);
    }
  };

  if (user?.role && !can(user.role, 'team:read')) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <div className="flex flex-col items-center justify-center text-center p-8 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)]">
          <div className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger)] rounded-full mb-3">
            <ShieldAlert size={28} />
          </div>
          <h2 className="text-lg font-bold text-[var(--color-text)]">Acceso No Autorizado</h2>
          <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-md">
            No tienes los permisos necesarios para ver o gestionar el equipo de trabajo.
          </p>
        </div>
      </div>
    );
  }

  if (isLoadingMembers) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto p-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (membersError) {
    return (
      <div className="max-w-5xl mx-auto p-4">
        <ErrorState
          error={membersError}
          title="Error al cargar el equipo"
          message="No pudimos obtener la lista de colaboradores. Por favor intenta de nuevo."
          onRetry={() => refetchMembers()}
        />
      </div>
    );
  }

  const canManageTeam = user?.role ? can(user.role, 'team:manage') : false;

  return (
    <div className="space-y-8 pb-20 max-w-5xl mx-auto">
      <InviteMemberDialog
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        onInvite={handleInvite}
        isLoading={inviteMutation.isPending}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--color-text)]">Equipo y Accesos</h1>
            <Badge variant="info" className="text-[11px]">
              {members.length} Colaboradores
            </Badge>
          </div>
          <p className="text-sm text-[var(--color-text-muted)]">
            Gestiona quién trabaja en la cuenta y los permisos asignados por rol
          </p>
        </div>

        {canManageTeam && (
          <Button
            variant="primary"
            onClick={() => setIsInviteOpen(true)}
            className="w-full sm:w-auto"
          >
            <UserPlus size={16} /> <span>Invitar Colaborador</span>
          </Button>
        )}
      </div>

      {/* Pending Invitations Section */}
      <InvitationList
        invitations={invitations}
        onResend={handleResendInvitation}
        onRevoke={handleRevokeInvitation}
      />

      {/* Active Members Section */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold text-[var(--color-text)] uppercase tracking-wider">
          Miembros Activos
        </h2>

        {members.length === 0 ? (
          <EmptyState
            title="Sin miembros"
            description="No hay colaboradores registrados en este momento."
          />
        ) : (
          <MemberList
            members={members}
            currentUserId={user?.id}
            onUpdateRole={handleUpdateRole}
            onRemove={handleRemoveMember}
            onUpdateAvailability={handleUpdateAvailability}
          />
        )}
      </div>

      {/* Permissions Matrix */}
      <PermissionsMatrix />
    </div>
  );
};
