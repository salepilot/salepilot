import type { TeamMember } from '@/shared/api';
import type { TeamInvitation } from '@/mocks/fixtures/team';

export interface TeamMemberViewModel {
  id: string;
  name: string;
  email: string;
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  status: 'active' | 'suspended';
  availability: 'available' | 'busy' | 'offline';
  joinedAt: Date;
  lastActiveAt?: Date | undefined;
  avatarUrl?: string | undefined;
}

export interface TeamInvitationViewModel {
  id: string;
  email: string;
  role: 'admin' | 'agent' | 'viewer';
  invitedBy: string;
  invitedAt: Date;
  expiresAt: Date;
  status: 'pending' | 'accepted' | 'expired';
}

export const mapTeamMemberDtoToViewModel = (dto: TeamMember): TeamMemberViewModel => {
  const d = dto as unknown as { name?: string; joinedAt?: string; lastActiveAt?: string; avatarUrl?: string; availability?: 'available' | 'busy' | 'offline' };
  return {
    id: dto.id,
    name: dto.fullName || d.name || 'Miembro',
    email: dto.email,
    role: dto.role,
    status: dto.status === 'active' ? 'active' : 'suspended',
    availability: (dto as unknown as { availability?: 'available' | 'busy' | 'offline' }).availability || d.availability || 'available',
    joinedAt: new Date(dto.createdAt || d.joinedAt || Date.now()),
    ...(d.lastActiveAt ? { lastActiveAt: new Date(d.lastActiveAt) } : {}),
    ...(d.avatarUrl ? { avatarUrl: d.avatarUrl } : {}),
  };
};

export const mapTeamInvitationDtoToViewModel = (dto: TeamInvitation): TeamInvitationViewModel => ({
  id: dto.id,
  email: dto.email,
  role: dto.role,
  invitedBy: dto.invitedBy,
  invitedAt: new Date(dto.invitedAt),
  expiresAt: new Date(dto.expiresAt),
  status: dto.status,
});
