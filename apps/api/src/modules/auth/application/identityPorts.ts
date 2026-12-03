import type { components, operations } from '@salepilot/contract';

/** Persona ya validada por el proveedor. `subject` es estable; el correo puede cambiar en Google. */
export interface GoogleIdentity {
  subject: string;
  email: string;
  name: string | null;
}

/**
 * Google OAuth 2.0 / OpenID Connect. El adaptador valida el `id_token` (firma, `iss`, `aud`, `exp`, `nonce` y
 * `email_verified`); un `id_token` que no pasa todo no llega a ser una `GoogleIdentity`.
 */
export interface GoogleIdentityPort {
  /** 502 `AUTH_PROVIDER_ERROR` si Google no está configurado. */
  authorizationUrl(input: { state: string; nonce: string; codeChallenge: string }): string;
  /** Cambia el código por el `id_token` y lo valida. Lanza `GoogleRejectedError` o `UpstreamError`. */
  exchange(input: { code: string; codeVerifier: string; nonce: string }): Promise<GoogleIdentity>;
}

/** El proveedor respondió, pero el código o el `id_token` no son válidos. Sin motivo: no se filtra nada. */
export class GoogleRejectedError extends Error {
  constructor() {
    super('Google rechazó la autenticación.');
    this.name = 'GoogleRejectedError';
  }
}

export type OAuthIntent = 'login' | 'signup' | 'link';

export interface OAuthStateRecord {
  /** SHA-256 del `state`; el valor real solo viaja en la URL de Google. */
  stateHash: string;
  /** SHA-256 de la cookie de enlace: liga el flujo a este navegador. */
  bindingHash: string;
  intent: OAuthIntent;
  /** Quien vincula (solo `link`); `null` en acceso y alta. */
  userId: string | null;
  codeVerifier: string;
  nonce: string;
  expiresAt: Date;
}

export interface OAuthStateStore {
  save(record: OAuthStateRecord, now: Date): Promise<void>;
  /** Atómico y de un solo uso: devuelve el registro vigente y lo borra; el segundo intento recibe `null`. */
  consume(stateHash: string, now: Date): Promise<OAuthStateRecord | null>;
}

/** Aleatorios y hashes de los flujos federados. */
export interface IdentityCrypto {
  /** 32 bytes aleatorios en base64url. */
  random(): string;
  sha256(value: string): string;
  /** Desafío PKCE S256 del verificador. */
  pkceChallenge(verifier: string): string;
  /** Comparación en tiempo constante. */
  equals(a: string, b: string): boolean;
}

/** Bytes respaldados por un ArrayBuffer propio, como los pide @simplewebauthn/server. */
export type Bytes = Uint8Array<ArrayBuffer>;

export type PasskeyAttachment = 'platform' | 'cross-platform';

export interface PasskeyRecord {
  id: string;
  /** Identidad global de la persona: las passkeys no pertenecen a un negocio. */
  userId: string;
  credentialId: string;
  /** Clave pública COSE. No es secreta. */
  publicKey: Bytes;
  counter: number;
  transports: string[];
  attachment: PasskeyAttachment | null;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

export interface PasskeyStore {
  listByUser(userId: string): Promise<PasskeyRecord[]>;
  countByUser(userId: string): Promise<number>;
  findByCredentialId(credentialId: string): Promise<PasskeyRecord | null>;
  /** `duplicate`: la credencial ya está registrada (índice único). */
  insert(record: PasskeyRecord): Promise<'created' | 'duplicate'>;
  rename(id: string, userId: string, name: string): Promise<PasskeyRecord | null>;
  remove(id: string, userId: string): Promise<boolean>;
  /**
   * Sube el contador y la fecha de uso solo si el contador guardado sigue siendo `expected`: dos
   * autenticaciones simultáneas con la misma credencial no pueden pasar ambas.
   */
  advanceCounter(id: string, expected: number, next: number, now: Date): Promise<boolean>;
}

export type ChallengeKind = 'register' | 'login';

export interface ChallengeRecord {
  id: string;
  kind: ChallengeKind;
  /** Desafío en base64url. */
  challenge: string;
  /** Quien registra (solo `register`). */
  userId: string | null;
  expiresAt: Date;
}

export interface ChallengeStore {
  save(record: ChallengeRecord, now: Date): Promise<void>;
  /** Atómico y de un solo uso: lo borra al leerlo, venza o no, y solo lo devuelve si estaba vigente. */
  consume(id: string, kind: ChallengeKind, now: Date): Promise<ChallengeRecord | null>;
}

type JsonOf<Id extends keyof operations, Status extends number> = operations[Id]['responses'] extends {
  [Key in Status]: { content: { 'application/json': infer Body } };
}
  ? Body
  : never;

export type LoginOptions = JsonOf<'authPasskeyOptions', 200>['publicKey'];
export type RegistrationOptions = JsonOf<'authPasskeyRegistrationOptions', 200>['publicKey'];
export type PasskeyAssertion = components['schemas']['PasskeyCredential'];
export type PasskeyAttestation = components['schemas']['PasskeyAttestationCredential'];

export interface CredentialDescriptor {
  id: string;
  transports: string[];
}

export interface VerifiedRegistration {
  credentialId: string;
  publicKey: Bytes;
  counter: number;
  transports: string[];
}

/** WebAuthn detrás de un puerto: la librería y la configuración del RP no salen del adaptador. */
export interface WebAuthnPort {
  /** Ids base64url de las opciones: `challenge` es lo que se guarda para verificar. */
  registrationOptions(input: {
    userId: string;
    email: string;
    displayName: string;
    exclude: readonly CredentialDescriptor[];
  }): Promise<RegistrationOptions>;
  /** `null` si la atestación no es válida (desafío, origen, RP ID o firma). */
  verifyRegistration(input: { challenge: string; credential: PasskeyAttestation }): Promise<VerifiedRegistration | null>;
  authenticationOptions(input: { allow: readonly CredentialDescriptor[] }): Promise<LoginOptions>;
  /** Contador nuevo, o `null` si la aserción no es válida (incluye un contador que retrocede). */
  verifyAuthentication(input: {
    challenge: string;
    credential: PasskeyAssertion;
    stored: { credentialId: string; publicKey: Bytes; counter: number; transports: string[] };
  }): Promise<{ newCounter: number; userVerified: boolean } | null>;
}
