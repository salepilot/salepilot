import type { components } from '@/shared/api';

type UserDto = components['schemas']['User'];

export interface UserViewModel {
  id: string;
  email: string;
  name: string;
  role: UserDto['role'];
  tenantId: string;
  companyName: string;
  avatarUrl: string | null;
}

export const mapUserDtoToViewModel = (dto: UserDto): UserViewModel => ({
  id: dto.id,
  email: dto.email,
  name: dto.fullName,
  role: dto.role,
  tenantId: dto.tenantId,
  companyName: dto.companyName,
  avatarUrl: dto.avatarUrl ?? null,
});
