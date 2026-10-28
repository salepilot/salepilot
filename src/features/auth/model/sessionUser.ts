import type { components } from '@/shared/api';
import type { User } from '@/shared/entitlements';

type SessionUserDto = components['schemas']['User'];

/** Convierte el usuario del contrato en el usuario de sesión que guarda AuthContext (solo en memoria). */
export const toSessionUser = (dto: SessionUserDto): User => ({
  id: dto.id,
  email: dto.email,
  fullName: dto.fullName,
  role: dto.role,
  tenantId: dto.tenantId,
});
