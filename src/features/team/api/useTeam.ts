import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { teamKeys } from './queryKeys';
import {
  mapTeamMemberDtoToViewModel,
  mapTeamInvitationDtoToViewModel,
  type TeamMemberViewModel,
  type TeamInvitationViewModel,
} from './mappers';
import { EMPTY_TEAM_ERROR, type InvitableRole, type MemberAvailability } from './team.constants';

const STALE_MS = 5 * 60_000;

export const useTeamMembers = () =>
  useQuery<TeamMemberViewModel[], Error>({
    queryKey: teamKeys.members(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/team/members');
      if (!data) throw new Error(EMPTY_TEAM_ERROR);
      return data.items.map(mapTeamMemberDtoToViewModel);
    },
    staleTime: STALE_MS,
  });

export const useTeamInvitations = () =>
  useQuery<TeamInvitationViewModel[], Error>({
    queryKey: teamKeys.invitations(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/team/invitations');
      if (!data) throw new Error(EMPTY_TEAM_ERROR);
      return data.items.map(mapTeamInvitationDtoToViewModel);
    },
    staleTime: STALE_MS,
  });

export const useInviteTeamMember = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { email: string; role: InvitableRole }>({
    mutationFn: async ({ email, role }) => {
      await apiClient.POST('/team/invitations', { body: { email, role } });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.invitations() });
    },
  });
};

export const useUpdateMemberRole = () => {
  const queryClient = useQueryClient();
  return useMutation<TeamMemberViewModel, Error, { id: string; role: InvitableRole }>({
    mutationFn: async ({ id, role }) => {
      const { data } = await apiClient.PATCH('/team/members/{id}', { params: { path: { id } }, body: { role } });
      if (!data) throw new Error(EMPTY_TEAM_ERROR);
      return mapTeamMemberDtoToViewModel(data);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.members() });
    },
  });
};

export const useUpdateMemberAvailability = () => {
  const queryClient = useQueryClient();
  return useMutation<TeamMemberViewModel, Error, { id: string; availability: MemberAvailability }>({
    mutationFn: async ({ id, availability }) => {
      const { data } = await apiClient.PATCH('/team/members/{id}', { params: { path: { id } }, body: { availability } });
      if (!data) throw new Error(EMPTY_TEAM_ERROR);
      return mapTeamMemberDtoToViewModel(data);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.members() });
    },
  });
};

export const useRemoveMember = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.DELETE('/team/members/{id}', { params: { path: { id } } });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.members() });
    },
  });
};

export const useResendInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.POST('/team/invitations/{id}/resend', { params: { path: { id } } });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.invitations() });
    },
  });
};

export const useRevokeInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.DELETE('/team/invitations/{id}', { params: { path: { id } } });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: teamKeys.invitations() });
    },
  });
};
