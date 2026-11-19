import { authLastMethod } from '../../../shared/errors.js';
import { countAccessMethods } from '../domain/identityPolicy.js';
import type { UserRecord } from '../domain/types.js';

/**
 * Lanza 409 `AUTH_LAST_METHOD` si, tras quitar un método, la persona se quedaría sin ninguno. `remaining` cuenta
 * lo que queda de identidades y de passkeys; la contraseña se lee de la cuenta.
 */
export const requireAnotherMethod = (user: UserRecord, remaining: { identities: number; passkeys: number }): void => {
  if (countAccessMethods({ hasPassword: user.passwordHash !== null, ...remaining }) < 1) {
    throw authLastMethod();
  }
};
