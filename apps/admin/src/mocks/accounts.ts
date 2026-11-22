import { CP_ROLES, permissionsOf, type CpRole } from '@salepilot/auth-rbac';
import type { CpAccount } from '@/shared/api';

/** Cuentas de prueba, una por rol. Solo existen en los mocks de desarrollo. */
export const MOCK_PASSWORD = 'Mock-Password-1';
/** Código TOTP que aceptan los mocks (no hay secreto real). */
export const MOCK_TOTP_CODE = '123456';

const EMAIL_PREFIX: Record<CpRole, string> = {
  SUPER_ADMIN: 'super',
  OPS_ADMIN: 'ops',
  SUPPORT_ADMIN: 'support',
  UI_QA_ADMIN: 'qa',
  DEVELOPER: 'dev',
  DESIGN_ADMIN: 'design',
};

export const MOCK_ACCOUNTS: readonly CpAccount[] = CP_ROLES.map((role) => ({
  id: `cpa_${EMAIL_PREFIX[role]}`,
  email: `${EMAIL_PREFIX[role]}@salepilot.test`,
  fullName: `Cuenta ${EMAIL_PREFIX[role]}`,
  role,
  permissions: [...permissionsOf({ role })],
  mfaEnabled: true,
  mfaEnrollmentOpen: false,
  recoveryCodesRemaining: 10,
}));

export const findMockAccountByEmail = (email: string): CpAccount | undefined =>
  MOCK_ACCOUNTS.find((account) => account.email === email.trim().toLowerCase());

export const findMockAccountById = (id: string): CpAccount | undefined => MOCK_ACCOUNTS.find((account) => account.id === id);
