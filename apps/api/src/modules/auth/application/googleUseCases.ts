import { newId } from '../../../shared/ids.js';
import { notFound, unauthenticated } from '../../../shared/errors.js';
import { LINK_RETURN_PATH, OAUTH_POLICY } from '../domain/identityPolicy.js';
import { requireAnotherMethod } from './accessMethods.js';
import { recordFederatedFailure, throttledFor, type IdentityDeps } from './identityDeps.js';
import { GoogleRejectedError, type GoogleIdentity, type OAuthIntent } from './identityPorts.js';
import type { IssuedSession } from './sessions.js';
import { SIGNUP_SESSION_SECONDS } from './signupUseCases.js';
import { openSession } from './useCases.js';

export interface GoogleStart {
  authorizationUrl: string;
  /** Valor de la cookie que liga el `state` a este navegador. */
  binding: string;
}

/** Guarda el `state` (con PKCE y nonce) y arma la URL de Google. Con Google sin configurar, 502 `AUTH_PROVIDER_ERROR`. */
export const startGoogle = async (
  deps: IdentityDeps,
  input: { intent: OAuthIntent; userId: string | null },
): Promise<GoogleStart> => {
  const state = deps.identityCrypto.random();
  const nonce = deps.identityCrypto.random();
  const codeVerifier = deps.identityCrypto.random();
  const binding = deps.identityCrypto.random();

  // Primero la URL: sin configuración falla aquí y no deja un `state` huérfano guardado.
  const authorizationUrl = deps.google.authorizationUrl({
    state,
    nonce,
    codeChallenge: deps.identityCrypto.pkceChallenge(codeVerifier),
  });
  const now = deps.clock.now();
  await deps.oauthStates.save(
    {
      stateHash: deps.identityCrypto.sha256(state),
      bindingHash: deps.identityCrypto.sha256(binding),
      intent: input.intent,
      userId: input.userId,
      codeVerifier,
      nonce,
      expiresAt: new Date(now.getTime() + OAUTH_POLICY.stateTtlMinutes * 60_000),
    },
    now,
  );
  return { authorizationUrl, binding };
};

export type GoogleOutcome =
  | { kind: 'login'; session: IssuedSession }
  | { kind: 'linked'; returnTo: string }
  | { kind: 'signup'; signupToken: string }
  | { kind: 'failed'; reason: 'oauth_failed' | 'rate_limited'; returnTo: string | null };

export interface GoogleCallbackInput {
  code?: string;
  state?: string;
  /** Parámetro `error` de Google: la persona canceló o Google rechazó la solicitud. */
  providerError?: string;
  /** Cookie de enlace del navegador. */
  binding?: string;
  /** Clave de límite por IP (`throttleKey`). */
  throttle: string;
}

const failed = (reason: 'oauth_failed' | 'rate_limited', returnTo: string | null = null): GoogleOutcome => ({
  kind: 'failed',
  reason,
  returnTo,
});

/**
 * Cierra el flujo de Google. Nunca lanza por un problema del flujo: cada uno es un resultado cerrado que la capa
 * HTTP convierte en la redirección del catálogo, sin mensajes del proveedor.
 *
 * - Identidad ya vinculada: abre sesión.
 * - Identidad nueva y correo libre: abre la sesión de alta (los términos se aceptan en `/auth/signup/complete`).
 * - Identidad nueva y correo de una cuenta existente: NO se vincula sola; se entra con otro método y se vincula
 *   desde Métodos de acceso (un correo de Google Workspace no prueba ser el dueño de la cuenta).
 */
export const completeGoogle = async (deps: IdentityDeps, input: GoogleCallbackInput): Promise<GoogleOutcome> => {
  if (!input.state || !input.binding) {
    return failed('oauth_failed');
  }
  // El `state` se gasta primero, pase lo que pase después: un solo uso.
  const now = deps.clock.now();
  const record = await deps.oauthStates.consume(deps.identityCrypto.sha256(input.state), now);
  if (!record || !deps.identityCrypto.equals(record.bindingHash, deps.identityCrypto.sha256(input.binding))) {
    await recordFederatedFailure(deps, input.throttle);
    return failed('oauth_failed');
  }
  const returnTo = record.intent === 'link' ? LINK_RETURN_PATH : null;

  if ((await throttledFor(deps, input.throttle)) !== null) {
    return failed('rate_limited', returnTo);
  }
  if (input.providerError || !input.code) {
    return failed('oauth_failed', returnTo);
  }

  let identity: GoogleIdentity;
  try {
    identity = await deps.google.exchange({ code: input.code, codeVerifier: record.codeVerifier, nonce: record.nonce });
  } catch (error) {
    // Un código o un `id_token` inválidos cuentan como intento fallido; una caída de Google, no.
    if (error instanceof GoogleRejectedError) {
      await recordFederatedFailure(deps, input.throttle);
    }
    return failed('oauth_failed', returnTo);
  }

  const outcome =
    record.intent === 'link' ? await linkIdentity(deps, record.userId, identity) : await signInOrStartSignup(deps, identity);
  if (outcome.kind === 'failed') {
    await recordFederatedFailure(deps, input.throttle);
    return { ...outcome, returnTo };
  }
  await deps.loginAttempts.clear(input.throttle);
  return outcome;
};

const linkIdentity = async (deps: IdentityDeps, userId: string | null, identity: GoogleIdentity): Promise<GoogleOutcome> => {
  const user = userId ? await deps.store.findUserById(userId) : null;
  if (!user) {
    return failed('oauth_failed');
  }
  const owner = await deps.store.findUserByIdentity('google', identity.subject);
  if (owner) {
    // Ya vinculada a esta persona: repetir no cambia nada. A otra persona: no se revela de quién.
    return owner.id === user.id ? { kind: 'linked', returnTo: LINK_RETURN_PATH } : failed('oauth_failed');
  }
  const added = await deps.store.addIdentity(
    user.id,
    { id: newId('idn'), provider: 'google', subject: identity.subject },
    deps.clock.now(),
  );
  return added === 'added' ? { kind: 'linked', returnTo: LINK_RETURN_PATH } : failed('oauth_failed');
};

const signInOrStartSignup = async (deps: IdentityDeps, identity: GoogleIdentity): Promise<GoogleOutcome> => {
  const linked = await deps.store.findUserByIdentity('google', identity.subject);
  if (linked) {
    try {
      return { kind: 'login', session: await openSession(deps, linked) };
    } catch {
      // Sin negocio activo: el mismo resultado cerrado, sin explicar por qué.
      return failed('oauth_failed');
    }
  }
  if (await deps.store.findUserByEmail(identity.email)) {
    return failed('oauth_failed');
  }

  const now = deps.clock.now();
  const session = deps.refreshTokens.create();
  await deps.signups.createSession(
    {
      tokenHash: session.tokenHash,
      email: identity.email,
      userId: newId('usr'),
      tenantId: newId('ten'),
      membershipId: newId('mem'),
      identity: { id: newId('idn'), provider: 'google', subject: identity.subject },
      expiresAt: new Date(now.getTime() + SIGNUP_SESSION_SECONDS * 1000),
    },
    now,
  );
  return { kind: 'signup', signupToken: session.token };
};

/** Desvincula una identidad. Nunca deja a la cuenta sin método de acceso (409 `AUTH_LAST_METHOD`). */
export const deleteIdentity = async (deps: IdentityDeps, userId: string, identityId: string): Promise<void> => {
  const user = await deps.store.findUserById(userId);
  if (!user) {
    throw unauthenticated();
  }
  if (!user.identities.some((identity) => identity.id === identityId)) {
    throw notFound();
  }
  requireAnotherMethod(user, { identities: user.identities.length - 1, passkeys: await deps.passkeys.countByUser(userId) });
  await deps.store.removeIdentity(userId, identityId);
};
