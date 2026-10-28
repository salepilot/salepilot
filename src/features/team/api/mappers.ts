import type { components } from '@/shared/api';

type TeamMemberDto = components['schemas']['TeamMember'];
type TeamInvitationDto = components['schemas']['TeamInvitation'];

export interface TeamMemberViewModel {
  id: string;
  name: string;
  email: string;
  role: TeamMemberDto['role'];
  status: TeamMemberDto['status'];
  availability: TeamMemberDto['availability'];
  joinedAt: Date;
}

export interface TeamInvitationViewModel {
  id: string;
  email: string;
  role: TeamInvitationDto['role'];
  invitedBy: string;
  invitedAt: Date;
  expiresAt: Date;
  status: TeamInvitationDto['status'];
}

export const mapTeamMemberDtoToViewModel = (dto: TeamMemberDto): TeamMemberViewModel => ({
  id: dto.id,
  name: dto.fullName,
  email: dto.email,
  role: dto.role,
  status: dto.status,
  availability: dto.availability,
  joinedAt: new Date(dto.createdAt),
});

export const mapTeamInvitationDtoToViewModel = (dto: TeamInvitationDto): TeamInvitationViewModel => ({
  id: dto.id,
  email: dto.email,
  role: dto.role,
  invitedBy: dto.invitedByName,
  invitedAt: new Date(dto.createdAt),
  expiresAt: new Date(dto.expiresAt),
  status: dto.status,
});
