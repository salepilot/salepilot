import type { components } from '@salepilot/contract';
import { newId } from '../../../shared/ids.js';
import { authPasskeyInvalid, notFound, passkeyExists, passkeyLimitReached, unauthenticated, validationFailed } from '../../../shared/errors.js';
import { PASSKEY_POLICY } from '../domain/identityPolicy.js';
import type { AuthContext } from '../domain/types.js';
import { requireAnotherMethod } from './accessMethods.js';
import { recordFederatedFailure, requireNotThrottled, throttleKey, type IdentityDeps } from './identityDeps.js';
import type {
  LoginOptions,
  PasskeyAssertion,
  PasskeyAttestation,
  PasskeyRecord,
  RegistrationOptions,
} from './identityPorts.js';
import { openSession, type AccessOutcome } from './useCases.js';

export type PasskeyView = components['schemas']['Passkey'];

export const toPasskeyView = (passkey: PasskeyRecord): PasskeyView => ({
  id: passkey.id,
  name: passkey.name,
  authenticatorAttachment: passkey.attachment,
  createdAt: passkey.createdAt.toISOString(),
  lastUsedAt: passkey.lastUsedAt ? passkey.lastUsedAt.toISOString() : null,
});

/** Id de la persona en WebAuthn (`userHandle`): el de la cuenta, en base64url. */
const userHandleOf = (userId: string): string => Buffer.from(userId).toString('base64url');

const expiry = (deps: IdentityDeps): Date => new Date(deps.clock.now().getTime() + PASSKEY_POLICY.challengeTtlMinutes * 60_000);

const requireName = (name: string): string => {
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed.length > 60) {
    throw validationFailed([{ field: 'name', error: 'Escribe un nombre de hasta 60 caracteres.' }]);
  }
  return trimmed;
};

/**
 * Opciones de `navigator.credentials.get`. Sin correo, el autenticador ofrece las passkeys detectables. Con correo se
 * limita a las de esa cuenta; si el correo no existe o no tiene passkeys se devuelve una credencial falsa y estable
 * (derivada del correo con el secreto del servidor), para que la respuesta no revele si la cuenta existe.
 */
export const passkeyLoginOptions = async (
  deps: IdentityDeps,
  input: { email?: string; ip: string },
): Promise<{ challengeId: string; publicKey: LoginOptions }> => {
  await requireNotThrottled(deps, throttleKey(deps, input.ip));

  let allow: Array<{ id: string; transports: string[] }> = [];
  if (input.email !== undefined) {
    const email = input.email.trim().toLowerCase();
    const user = await deps.store.findUserByEmail(email);
    const passkeys = user ? await deps.passkeys.listByUser(user.id) : [];
    allow =
      passkeys.length > 0
        ? passkeys.map((passkey) => ({ id: passkey.credentialId, transports: passkey.transports }))
        : [{ id: Buffer.from(deps.codeCrypto.hashCode(email, 'login', 'passkey-decoy'), 'hex').toString('base64url'), transports: ['internal'] }];
  }

  const publicKey = await deps.webauthn.authenticationOptions({ allow });
  const challengeId = newId('pkc');
  await deps.challenges.save(
    { id: challengeId, kind: 'login', challenge: publicKey.challenge, userId: null, expiresAt: expiry(deps) },
    deps.clock.now(),
  );
  return { challengeId, publicKey };
};

/** Inicia sesión con una passkey. Todo fallo es el mismo 401 `AUTH_PASSKEY_INVALID` y cuenta contra la IP. */
export const passkeyLogin = async (
  deps: IdentityDeps,
  input: { challengeId: string; credential: PasskeyAssertion; ip: string },
): Promise<AccessOutcome> => {
  const key = throttleKey(deps, input.ip);
  await requireNotThrottled(deps, key);

  const reject = async (): Promise<never> => {
    await recordFederatedFailure(deps, key);
    throw authPasskeyInvalid(401);
  };

  // El desafío se gasta primero: sea cual sea el resultado, no sirve una segunda vez.
  const challenge = await deps.challenges.consume(input.challengeId, 'login', deps.clock.now());
  const stored = challenge ? await deps.passkeys.findByCredentialId(input.credential.id) : null;
  if (!challenge || !stored) {
    return reject();
  }
  const handle = input.credential.response.userHandle;
  if (typeof handle === 'string' && handle !== userHandleOf(stored.userId)) {
    return reject();
  }

  const verified = await deps.webauthn.verifyAuthentication({
    challenge: challenge.challenge,
    credential: input.credential,
    stored: { credentialId: stored.credentialId, publicKey: stored.publicKey, counter: stored.counter, transports: stored.transports },
  });
  // El contador solo avanza si nadie lo cambió entre medias: una credencial clonada no gana la carrera.
  if (!verified || !(await deps.passkeys.advanceCounter(stored.id, stored.counter, verified.newCounter, deps.clock.now()))) {
    return reject();
  }

  const user = await deps.store.findUserById(stored.userId);
  if (!user) {
    return reject();
  }
  try {
    // Sin verificación de usuario la passkey es un solo factor: con dos pasos activados también se pide el código.
    const outcome = await openSession(deps, user, { strongFactor: verified.userVerified });
    await deps.loginAttempts.clear(key);
    return outcome;
  } catch {
    // Cuenta sin negocio activo.
    return reject();
  }
};

export const listPasskeys = async (deps: IdentityDeps, auth: AuthContext): Promise<PasskeyView[]> =>
  (await deps.passkeys.listByUser(auth.userId)).map(toPasskeyView);

/** Opciones de `navigator.credentials.create`. 409 si la cuenta ya tiene `PASSKEY_POLICY.maxPerUser` passkeys. */
export const passkeyRegistrationOptions = async (
  deps: IdentityDeps,
  auth: AuthContext,
  input: { ip: string },
): Promise<{ challengeId: string; publicKey: RegistrationOptions }> => {
  await requireNotThrottled(deps, throttleKey(deps, input.ip));
  const user = await deps.store.findUserById(auth.userId);
  if (!user) {
    throw unauthenticated();
  }
  const existing = await deps.passkeys.listByUser(user.id);
  if (existing.length >= PASSKEY_POLICY.maxPerUser) {
    throw passkeyLimitReached(PASSKEY_POLICY.maxPerUser);
  }

  const publicKey = await deps.webauthn.registrationOptions({
    userId: user.id,
    email: user.email,
    displayName: user.fullName,
    exclude: existing.map((passkey) => ({ id: passkey.credentialId, transports: passkey.transports })),
  });
  const challengeId = newId('pkr');
  await deps.challenges.save(
    { id: challengeId, kind: 'register', challenge: publicKey.challenge, userId: user.id, expiresAt: expiry(deps) },
    deps.clock.now(),
  );
  return { challengeId, publicKey };
};

/** Verifica la atestación y guarda la passkey con su contador de firmas. */
export const createPasskey = async (
  deps: IdentityDeps,
  auth: AuthContext,
  input: { challengeId: string; name: string; credential: PasskeyAttestation; ip: string },
): Promise<PasskeyView> => {
  const key = throttleKey(deps, input.ip);
  await requireNotThrottled(deps, key);
  const name = requireName(input.name);

  const reject = async (): Promise<never> => {
    await recordFederatedFailure(deps, key);
    throw authPasskeyInvalid(400);
  };

  const challenge = await deps.challenges.consume(input.challengeId, 'register', deps.clock.now());
  // El desafío es de quien lo pidió: otra sesión no puede completarlo.
  if (!challenge || challenge.userId !== auth.userId) {
    return reject();
  }
  const verified = await deps.webauthn.verifyRegistration({ challenge: challenge.challenge, credential: input.credential });
  if (!verified) {
    return reject();
  }
  if ((await deps.passkeys.countByUser(auth.userId)) >= PASSKEY_POLICY.maxPerUser) {
    throw passkeyLimitReached(PASSKEY_POLICY.maxPerUser);
  }

  const record: PasskeyRecord = {
    id: newId('pky'),
    userId: auth.userId,
    credentialId: verified.credentialId,
    publicKey: verified.publicKey,
    counter: verified.counter,
    transports: verified.transports,
    attachment: input.credential.authenticatorAttachment ?? null,
    name,
    createdAt: deps.clock.now(),
    lastUsedAt: null,
  };
  if ((await deps.passkeys.insert(record)) === 'duplicate') {
    throw passkeyExists();
  }
  return toPasskeyView(record);
};

export const renamePasskey = async (deps: IdentityDeps, auth: AuthContext, id: string, name: string): Promise<PasskeyView> => {
  const renamed = await deps.passkeys.rename(id, auth.userId, requireName(name));
  if (!renamed) {
    throw notFound();
  }
  return toPasskeyView(renamed);
};

/** Borra la passkey. Nunca deja a la cuenta sin método de acceso (409 `AUTH_LAST_METHOD`). */
export const deletePasskey = async (deps: IdentityDeps, auth: AuthContext, id: string): Promise<void> => {
  const user = await deps.store.findUserById(auth.userId);
  if (!user) {
    throw unauthenticated();
  }
  const passkeys = await deps.passkeys.listByUser(user.id);
  if (!passkeys.some((passkey) => passkey.id === id)) {
    throw notFound();
  }
  requireAnotherMethod(user, { identities: user.identities.length, passkeys: passkeys.length - 1 });
  await deps.passkeys.remove(id, user.id);
};
