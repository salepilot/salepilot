import type { MfaStore } from './mfaPorts.js';
import type { AuthStore } from './ports.js';

export interface SupportReset {
  email: string;
  /** Quién de soporte lo ejecuta y por qué: quedan en el registro. */
  operator: string;
  reason: string;
}

export type SupportResetResult = 'reset' | 'user_not_found' | 'not_enabled';

/**
 * Retira el segundo factor de una persona que perdió la app y los códigos, después de que soporte verifique su identidad.
 * No hay ruta HTTP a propósito: el factor es de la persona (global) y ningún negocio puede restablecerlo.
 */
export const resetMfaBySupport = async (
  deps: { store: Pick<AuthStore, 'findUserByEmail' | 'revokeUserFamiliesExcept'>; mfa: Pick<MfaStore, 'find' | 'remove' | 'recordEvent'> },
  input: SupportReset,
  now: Date,
): Promise<SupportResetResult> => {
  const user = await deps.store.findUserByEmail(input.email.trim().toLowerCase());
  if (!user) {
    return 'user_not_found';
  }
  if (!(await deps.mfa.find(user.id))?.enabledAt) {
    return 'not_enabled';
  }
  // El registro va primero: si algo falla después, queda constancia del intento.
  await deps.mfa.recordEvent(user.id, 'support_reset', now, { operator: input.operator, reason: input.reason });
  await deps.mfa.remove(user.id);
  await deps.store.revokeUserFamiliesExcept(user.id, null, now);
  return 'reset';
};
