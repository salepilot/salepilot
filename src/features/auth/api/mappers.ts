import type { User } from '@/shared/api';

export interface UserViewModel {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  tenantId: string;
  createdAt: Date;
}

export const mapUserDtoToViewModel = (dto: User): UserViewModel => ({
  id: dto.id,
  email: dto.email,
  name: dto.name,
  role: dto.role,
  tenantId: dto.tenantId,
  createdAt: new Date(dto.createdAt),
});
