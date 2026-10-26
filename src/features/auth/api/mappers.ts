import type { User } from '@/shared/api';

export interface UserViewModel {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  tenantId: string;
  createdAt: Date;
}

export const mapUserDtoToViewModel = (dto: User): UserViewModel => {
  const d = dto as any;
  return {
    id: dto.id,
    email: dto.email,
    name: dto.fullName || d.name || 'Usuario',
    role: dto.role,
    tenantId: dto.tenantId,
    createdAt: new Date(d.createdAt || Date.now()),
  };
};
