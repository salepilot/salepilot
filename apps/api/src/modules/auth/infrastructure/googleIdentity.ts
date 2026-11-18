import { createLocalJWKSet, errors, jwtVerify, type JSONWebKeySet } from 'jose';
import { z } from 'zod';
import { authProviderError } from '../../../shared/errors.js';
import { UpstreamError, type HttpClient } from '../../../shared/http/httpClient.js';
import { GoogleRejectedError, type GoogleIdentityPort } from '../application/identityPorts.js';
import type { Clock } from '../application/ports.js';

export interface GoogleOptions {
  clientId: string;
  clientSecret: string;
  /** Callback de este API, el mismo que se registró en Google. */
  redirectUri: string;
  authUrl: string;
  tokenUrl: string;
  jwksUrl: string;
  /** `https://accounts.google.com`; también se acepta sin esquema, como lo emite Google. */
  issuer: string;
  jwksCacheSeconds: number;
  http: HttpClient;
  clock: Clock;
}

const SCOPE = 'openid email profile';
/** Tolerancia de reloj entre Google y este servidor. */
const CLOCK_TOLERANCE_SECONDS = 60;
/** Si la llave del `id_token` no está en la caché, se vuelve a pedir el JWKS, pero no más seguido que esto. */
const JWKS_MIN_REFRESH_MS = 60_000;

const tokenResponseSchema = z.object({ id_token: z.string().min(1) });
const jwksSchema = z.object({ keys: z.array(z.looseObject({ kty: z.string() })).min(1) });
const claimsSchema = z.object({
  sub: z.string().min(1).max(255),
  email: z.string().min(3).max(320),
  // Google lo emite como booleano; algunos servidores compatibles lo mandan como texto.
  email_verified: z.union([z.boolean(), z.enum(['true', 'false']).transform((value) => value === 'true')]),
  name: z.string().max(200).optional(),
  nonce: z.string().min(1),
});

interface CachedKeys {
  keys: JSONWebKeySet;
  fetchedAt: number;
  expiresAt: number;
}

const maxAgeSeconds = (cacheControl: string | undefined): number | null => {
  const match = cacheControl?.match(/max-age=(\d+)/i);
  return match?.[1] ? Number(match[1]) : null;
};

/**
 * Google OAuth 2.0 con PKCE y OpenID Connect. Implementada, sin validar contra el proveedor real.
 * El intercambio del código es un `POST` sin reintentos: el código es de un solo uso y repetirlo siempre falla.
 */
export const createGoogleIdentity = (options: GoogleOptions): GoogleIdentityPort => {
  const issuers = [...new Set([options.issuer, options.issuer.replace(/^https?:\/\//, '')])];
  let cache: CachedKeys | null = null;
  let inflight: Promise<CachedKeys> | null = null;

  const fetchKeys = async (): Promise<CachedKeys> => {
    const response = await options.http.request({ method: 'GET', url: options.jwksUrl });
    if (!response.ok) {
      throw new UpstreamError('Google', 'status', response.status);
    }
    const parsed = jwksSchema.safeParse(response.json());
    if (!parsed.success) {
      throw new UpstreamError('Google', 'invalid_response', response.status);
    }
    const now = options.clock.now().getTime();
    const ttlSeconds = Math.min(maxAgeSeconds(response.headers['cache-control']) ?? options.jwksCacheSeconds, options.jwksCacheSeconds);
    return { keys: parsed.data, fetchedAt: now, expiresAt: now + ttlSeconds * 1000 };
  };

  /** Un solo pedido en vuelo: muchos callbacks a la vez no multiplican las llamadas a Google. */
  const loadKeys = async (forceRefresh: boolean): Promise<CachedKeys> => {
    const now = options.clock.now().getTime();
    if (cache && !forceRefresh && cache.expiresAt > now) {
      return cache;
    }
    if (cache && forceRefresh && now - cache.fetchedAt < JWKS_MIN_REFRESH_MS) {
      return cache;
    }
    inflight ??= fetchKeys().finally(() => {
      inflight = null;
    });
    cache = await inflight;
    return cache;
  };

  const verifyIdToken = async (idToken: string, expectedNonce: string, keys: CachedKeys) => {
    const { payload } = await jwtVerify(idToken, createLocalJWKSet(keys.keys), {
      issuer: issuers,
      audience: options.clientId,
      algorithms: ['RS256'],
      currentDate: options.clock.now(),
      clockTolerance: CLOCK_TOLERANCE_SECONDS,
      requiredClaims: ['exp', 'iat', 'sub'],
    });
    const claims = claimsSchema.parse(payload);
    if (claims.nonce !== expectedNonce || !claims.email_verified) {
      throw new GoogleRejectedError();
    }
    return claims;
  };

  return {
    authorizationUrl: ({ state, nonce, codeChallenge }) => {
      const url = new URL(options.authUrl);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('client_id', options.clientId);
      url.searchParams.set('redirect_uri', options.redirectUri);
      url.searchParams.set('scope', SCOPE);
      url.searchParams.set('state', state);
      url.searchParams.set('nonce', nonce);
      url.searchParams.set('code_challenge', codeChallenge);
      url.searchParams.set('code_challenge_method', 'S256');
      url.searchParams.set('prompt', 'select_account');
      return url.toString();
    },

    exchange: async ({ code, codeVerifier, nonce }) => {
      const response = await options.http.request({
        method: 'POST',
        url: options.tokenUrl,
        headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          code_verifier: codeVerifier,
          client_id: options.clientId,
          client_secret: options.clientSecret,
          redirect_uri: options.redirectUri,
        }),
      });
      if (response.status >= 500) {
        throw new UpstreamError('Google', 'status', response.status);
      }
      // 4xx (`invalid_grant`, código vencido o reutilizado): el código no sirve; no se dice por qué.
      const token = response.ok ? tokenResponseSchema.safeParse(response.json()) : null;
      if (!token?.success) {
        throw new GoogleRejectedError();
      }

      try {
        let claims;
        try {
          claims = await verifyIdToken(token.data.id_token, nonce, await loadKeys(false));
        } catch (error) {
          // Google rota sus llaves: una llave desconocida justifica un solo refresco de la caché.
          if (!(error instanceof errors.JWKSNoMatchingKey)) {
            throw error;
          }
          claims = await verifyIdToken(token.data.id_token, nonce, await loadKeys(true));
        }
        return { subject: claims.sub, email: claims.email.trim().toLowerCase(), name: claims.name?.trim() || null };
      } catch (error) {
        if (error instanceof UpstreamError) {
          throw error;
        }
        throw new GoogleRejectedError();
      }
    },
  };
};

/** Sin credenciales de Google (solo desarrollo y pruebas): toda operación responde 502 `AUTH_PROVIDER_ERROR`. */
export const createUnconfiguredGoogle = (): GoogleIdentityPort => ({
  authorizationUrl: () => {
    throw authProviderError();
  },
  exchange: () => Promise.reject(authProviderError()),
});
