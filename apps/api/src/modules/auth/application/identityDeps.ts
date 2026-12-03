import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { authRateLimited } from '../../../shared/errors.js';
import { FEDERATED_ACCESS_POLICY } from '../domain/identityPolicy.js';
import type {
  ChallengeStore,
  GoogleIdentityPort,
  IdentityCrypto,
  OAuthStateStore,
  PasskeyStore,
  WebAuthnPort,
} from './identityPorts.js';
import type { MfaCrypto } from './mfaPorts.js';
import type { SignupDeps } from './signupUseCases.js';

/** Todo lo que necesitan Google y las passkeys, sobre lo que ya tienen el acceso y el alta. */
export interface IdentityDeps extends SignupDeps {
  google: GoogleIdentityPort;
  oauthStates: OAuthStateStore;
  identityCrypto: IdentityCrypto;
  passkeys: PasskeyStore;
  challenges: ChallengeStore;
  webauthn: WebAuthnPort;
  mfaCrypto: MfaCrypto;
  cipher: FieldCipher;
  /** `false` sin llave de cifrado: la verificación en dos pasos no se puede activar. */
  mfaAvailable: boolean;
}

/**
 * Fallos recientes por IP, en la colección `login_attempts` con la clave en lugar del correo. La IP no se guarda:
 * solo su hash, y se borra sola al salir de la ventana.
 */
export const throttleKey = (deps: IdentityDeps, ip: string): string => `ip:${deps.identityCrypto.sha256(ip)}`;

/** Segundos que faltan para poder volver a intentar, o `null` si la IP no está limitada. */
export const throttledFor = async (deps: IdentityDeps, key: string): Promise<number | null> => {
  const now = deps.clock.now();
  const windowMs = FEDERATED_ACCESS_POLICY.windowMinutes * 60_000;
  const failures = await deps.loginAttempts.failuresSince(key, new Date(now.getTime() - windowMs));
  const oldest = failures[0];
  return oldest && failures.length >= FEDERATED_ACCESS_POLICY.maxFailures
    ? (oldest.getTime() + windowMs - now.getTime()) / 1000
    : null;
};

/** 429 `AUTH_RATE_LIMITED` si la IP agotó sus fallos. */
export const requireNotThrottled = async (deps: IdentityDeps, key: string): Promise<void> => {
  const wait = await throttledFor(deps, key);
  if (wait !== null) {
    throw authRateLimited(wait);
  }
};

export const recordFederatedFailure = async (deps: IdentityDeps, key: string): Promise<void> => {
  await deps.loginAttempts.recordFailure(key, deps.clock.now());
};
