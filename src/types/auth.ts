export type UserRole = 'admin' | 'manager' | 'viewer';

export type PermissionAction =
  | 'manage_billing'
  | 'manage_team'
  | 'customize_permissions'
  | 'manage_bots'
  | 'sync_odoo'
  | 'edit_catalog'
  | 'delete_product'
  | 'export_data'
  | 'reply_chats';

export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  customPermissions?: PermissionAction[];
};
