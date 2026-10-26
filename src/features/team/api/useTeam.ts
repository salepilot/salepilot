import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { teamKeys } from './queryKeys';
import {
  mapTeamMemberDtoToViewModel,
  mapTeamInvitationDtoToViewModel,
  type TeamMemberViewModel,
  type TeamInvitationViewModel,
} from './mappers';
import type { TeamInvitation } from '@/mocks/fixtures/team';

export const useTeamMembers = () => {
  return useQuery<TeamMemberViewModel[], Error>({
    queryKey: teamKeys.members(),
    queryFn: async () => {
      const response = await apiClient.GET('/team/members');
      if (response.error || !response.data) {
        throw new Error('Error al cargar miembros del equipo');
      }
      return response.data.items.map(mapTeamMemberDtoToViewModel);
    },
    staleTime: 5 * 60_000,
  });
};

export const useTeamInvitations = () => {
  return useQuery<TeamInvitationViewModel[], Error>({
    queryKey: teamKeys.invitations(),
    queryFn: async () => {
      const response = await (apiClient as unknown as {
        GET: (url: string) => Promise<{ data?: { items: TeamInvitation[] }; error?: unknown }>;
      }).GET('/team/invitations');
      if (response.error || !response.data) {
        return [];
      }
      return response.data.items.map(mapTeamInvitationDtoToViewModel);
    },
    staleTime: 5 * 60_000,
  });
};

export const useInviteTeamMember = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email, role }: { email: string; role: 'admin' | 'agent' | 'viewer' }) => {
      const response = await apiClient.POST('/team/invitations', {
        body: { email, role },
      });

      if (response.error || !response.data) {
        throw new Error('Error al invitar miembro');
      }

      return mapTeamInvitationDtoToViewModel(response.data as unknown as TeamInvitation);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.invitations() });
    },
  });
};

export const useUpdateMemberRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, role }: { id: string; role: 'admin' | 'agent' | 'viewer' }) => {
      const response = await apiClient.PATCH('/team/members/{id}', {
        params: { path: { id } },
        body: { role },
      });

      if (response.error || !response.data) {
        throw new Error('Error al actualizar rol del miembro');
      }

      return mapTeamMemberDtoToViewModel(response.data);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.members() });
    },
  });
};

export const useUpdateMemberAvailability = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, availability }: { id: string; availability: 'available' | 'busy' | 'offline' }) => {
      const response = await apiClient.PATCH('/team/members/{id}', {
        params: { path: { id } },
        body: { availability },
      });

      if (response.error || !response.data) {
        throw new Error('Error al actualizar disponibilidad');
      }

      return mapTeamMemberDtoToViewModel(response.data);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.members() });
    },
  });
};

export const useRemoveMember = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.DELETE('/team/members/{id}', {
        params: { path: { id } },
      });

      if (response.error) {
        throw new Error('Error al remover miembro');
      }

      return true;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.members() });
    },
  });
};

export const useResendInvitation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (invitationId: string) => {
      return { success: true, invitationId };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.invitations() });
    },
  });
};

export const useRevokeInvitation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (invitationId: string) => {
      return { success: true, invitationId };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.invitations() });
    },
  });
};
