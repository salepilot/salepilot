export type UserRole = 'owner' | 'admin' | 'agent' | 'viewer';

export type PermissionAction =
  | 'orders:read'
  | 'orders:write'
  /** Emitir la factura electrónica de un pedido: solo owner y admin (el servidor decide). */
  | 'orders:invoice'
  /** Pedir un reembolso y gestionar los incidentes de pago: owner y admin (el servidor decide). */
  | 'payments:refund'
  /** Confirmar o descartar un reembolso en curso: solo owner (separación de funciones; el servidor decide). */
  | 'payments:resolve'
  | 'conversations:read'
  | 'conversations:write'
  | 'contacts:read'
  | 'contacts:write'
  | 'bot:read'
  | 'bot:write'
  | 'channels:read'
  | 'channels:write'
  | 'team:read'
  | 'team:manage'
  | 'billing:read'
  | 'billing:manage'
  | 'data:manage';

const rolePermissions: Record<UserRole, PermissionAction[]> = {
  owner: [
    'orders:read',
    'orders:write',
    'orders:invoice',
    'payments:refund',
    'payments:resolve',
    'conversations:read',
    'conversations:write',
    'contacts:read',
    'contacts:write',
    'bot:read',
    'bot:write',
    'channels:read',
    'channels:write',
    'team:read',
    'team:manage',
    'billing:read',
    'billing:manage',
    'data:manage',
  ],
  admin: [
    'orders:read',
    'orders:write',
    'orders:invoice',
    'payments:refund',
    'conversations:read',
    'conversations:write',
    'contacts:read',
    'contacts:write',
    'bot:read',
    'bot:write',
    'channels:read',
    'channels:write',
    'team:read',
    'team:manage',
    'billing:read',
    'billing:manage',
    'data:manage',
  ],
  agent: [
    'orders:read',
    'orders:write',
    'conversations:read',
    'conversations:write',
    'contacts:read',
    'contacts:write',
    'bot:read',
    'channels:read',
    'team:read',
    'billing:read',
  ],
  viewer: [
    'orders:read',
    'conversations:read',
    'contacts:read',
    'bot:read',
    'channels:read',
    'team:read',
    'billing:read',
  ],
};

export const can = (role: UserRole | string | undefined, action: PermissionAction): boolean => {
  if (!role) return false;
  const normalizedRole = role.toLowerCase() as UserRole;
  const permissions = rolePermissions[normalizedRole];
  if (!permissions) return false;
  return permissions.includes(action);
};
