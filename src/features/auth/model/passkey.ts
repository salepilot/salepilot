import { apiClient, type components } from '@/shared/api';
import { env, isMockingEnabled } from '@/shared/config/env';

/** Motivo del fallo para que la interfaz elija el mensaje; nunca se muestra el error original. */
export type PasskeyFailure = 'unsupported' | 'cancelled' | 'failed';

export class PasskeyError extends Error {
  readonly reason: PasskeyFailure;

  constructor(reason: PasskeyFailure) {
    super(`passkey_${reason}`);
    this.name = new.target.name;
    this.reason = reason;
  }
}

/** Bandera de entorno: sin ella no se muestran el acceso ni la administración de passkeys (la API necesita WEBAUTHN_RP_ID, WEBAUTHN_RP_NAME y WEBAUTHN_ORIGINS). */
export const isPasskeyAuthEnabled = (): boolean => env.VITE_AUTH_PASSKEY_ENABLED;

/** WebAuthn necesita contexto seguro y un autenticador; con mocks activos se simula la ceremonia. */
export const isPasskeySupported = (): boolean => {
  if (isMockingEnabled) return true;
  if (typeof window === 'undefined') return false;
  return 'PublicKeyCredential' in window && typeof navigator.credentials?.get === 'function';
};

const base64UrlToBytes = (value: string): Uint8Array<ArrayBuffer> => {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
};

const bytesToBase64Url = (value: ArrayBuffer): string => {
  const bytes = new Uint8Array(value);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

type PasskeyCredential = components['schemas']['PasskeyCredential'];
type PasskeyAttestationCredential = components['schemas']['PasskeyAttestationCredential'];
type Passkey = components['schemas']['Passkey'];

type PasskeyPublicKeyOptions = {
  challenge: string;
  rpId: string;
  timeout: number;
  userVerification: 'required' | 'preferred' | 'discouraged';
  allowCredentials?: {
    type: 'public-key';
    id: string;
    transports?: ('usb' | 'nfc' | 'ble' | 'internal' | 'hybrid')[];
  }[];
};

type PasskeyRegistrationPublicKeyOptions = {
  challenge: string;
  rp: { id: string; name: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: { type: 'public-key'; alg: number }[];
  timeout: number;
  attestation: 'none' | 'indirect' | 'direct' | 'enterprise';
  authenticatorSelection: {
    residentKey: 'required' | 'preferred' | 'discouraged';
    userVerification: 'required' | 'preferred' | 'discouraged';
    authenticatorAttachment?: 'platform' | 'cross-platform';
  };
  excludeCredentials?: {
    type: 'public-key';
    id: string;
    transports?: ('usb' | 'nfc' | 'ble' | 'internal' | 'hybrid')[];
  }[];
};

/** Convierte la aserción del navegador al formato del contrato (buffers binarios en base64url). */
const serializeCredential = (credential: PublicKeyCredential): PasskeyCredential => {
  const { response } = credential;
  // Guarda de tipo en lugar de aserción: una respuesta de otro tipo es un fallo de la ceremonia.
  if (!(response instanceof AuthenticatorAssertionResponse)) throw new PasskeyError('failed');
  const attachment = credential.authenticatorAttachment;
  return {
    id: credential.id,
    rawId: bytesToBase64Url(credential.rawId),
    type: 'public-key',
    response: {
      clientDataJSON: bytesToBase64Url(response.clientDataJSON),
      authenticatorData: bytesToBase64Url(response.authenticatorData),
      signature: bytesToBase64Url(response.signature),
      userHandle: response.userHandle ? bytesToBase64Url(response.userHandle) : null,
    },
    clientExtensionResults: { ...credential.getClientExtensionResults() },
    ...(attachment === 'platform' || attachment === 'cross-platform' ? { authenticatorAttachment: attachment } : {}),
  };
};

const toRequestOptions = (publicKey: PasskeyPublicKeyOptions): PublicKeyCredentialRequestOptions => ({
  challenge: base64UrlToBytes(publicKey.challenge),
  rpId: publicKey.rpId,
  timeout: publicKey.timeout,
  userVerification: publicKey.userVerification,
  ...(publicKey.allowCredentials?.length
    ? {
        allowCredentials: publicKey.allowCredentials.map((credential) => ({
          type: credential.type,
          id: base64UrlToBytes(credential.id),
          ...(credential.transports ? { transports: credential.transports } : {}),
        })),
      }
    : {}),
});

const toCreationOptions = (publicKey: PasskeyRegistrationPublicKeyOptions): PublicKeyCredentialCreationOptions => ({
  challenge: base64UrlToBytes(publicKey.challenge),
  rp: publicKey.rp,
  user: { ...publicKey.user, id: base64UrlToBytes(publicKey.user.id) },
  pubKeyCredParams: publicKey.pubKeyCredParams,
  timeout: publicKey.timeout,
  attestation: publicKey.attestation,
  authenticatorSelection: publicKey.authenticatorSelection,
  ...(publicKey.excludeCredentials?.length
    ? {
        excludeCredentials: publicKey.excludeCredentials.map((credential) => ({
          type: credential.type,
          id: base64UrlToBytes(credential.id),
          ...(credential.transports ? { transports: credential.transports } : {}),
        })),
      }
    : {}),
});

/** Convierte la atestación del navegador al formato del contrato. */
const serializeAttestation = (credential: PublicKeyCredential): PasskeyAttestationCredential => {
  const { response } = credential;
  if (!(response instanceof AuthenticatorAttestationResponse)) throw new PasskeyError('failed');
  const attachment = credential.authenticatorAttachment;
  return {
    id: credential.id,
    rawId: bytesToBase64Url(credential.rawId),
    type: 'public-key',
    response: {
      clientDataJSON: bytesToBase64Url(response.clientDataJSON),
      attestationObject: bytesToBase64Url(response.attestationObject),
    },
    clientExtensionResults: { ...credential.getClientExtensionResults() },
    ...(attachment === 'platform' || attachment === 'cross-platform' ? { authenticatorAttachment: attachment } : {}),
  };
};

/** Con mocks activos no hay una passkey registrada: se envía una aserción simulada. */
/* eslint-disable i18next/no-literal-string -- buffers base64url de la aserción simulada, no texto visible */
const createMockCredential = (): PasskeyCredential => ({
  id: 'bW9jay1wYXNza2V5LWNyZWRlbnRpYWw',
  rawId: 'bW9jay1wYXNza2V5LWNyZWRlbnRpYWw',
  type: 'public-key',
  response: {
    clientDataJSON: 'bW9jay1jbGllbnQtZGF0YQ',
    authenticatorData: 'bW9jay1hdXRoZW50aWNhdG9yLWRhdGE',
    signature: 'bW9jay1zaWduYXR1cmU',
    userHandle: null,
  },
  clientExtensionResults: {},
  authenticatorAttachment: 'platform',
});
/* eslint-enable i18next/no-literal-string */

/** ID único de la credencial simulada, para poder registrar varias passkeys en los mocks. */
const createMockCredentialId = (): string => {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/* eslint-disable i18next/no-literal-string -- buffers base64url de la atestación simulada, no texto visible */
const createMockAttestation = (): PasskeyAttestationCredential => {
  const id = createMockCredentialId();
  return {
    id,
    rawId: id,
    type: 'public-key',
    response: {
      clientDataJSON: 'bW9jay1jbGllbnQtZGF0YQ',
      attestationObject: 'bW9jay1hdHRlc3RhdGlvbi1vYmplY3Q',
    },
    clientExtensionResults: {},
    authenticatorAttachment: 'platform',
  };
};
/* eslint-enable i18next/no-literal-string */

const isCancellation = (error: unknown): boolean =>
  typeof DOMException !== 'undefined' && error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError');

/** Opciones de la ceremonia de acceso: `conditional` ofrece la passkey desde el campo de correo sin diálogo previo. */
export interface PasskeyAssertionOptions {
  mediation?: 'conditional';
  signal?: AbortSignal;
}

/** Autocompletado condicional (WebAuthn): el navegador ofrece la passkey en el campo con autocomplete="… webauthn". */
export const isConditionalPasskeySupported = async (): Promise<boolean> => {
  if (isMockingEnabled || !isPasskeySupported()) return false;
  try {
    return (await PublicKeyCredential.isConditionalMediationAvailable?.()) === true;
  } catch {
    return false;
  }
};

async function requestAssertion(publicKey: PasskeyPublicKeyOptions, options: PasskeyAssertionOptions = {}): Promise<PasskeyCredential> {
  if (typeof navigator === 'undefined' || typeof navigator.credentials?.get !== 'function') {
    throw new PasskeyError('unsupported');
  }

  try {
    const credential = await navigator.credentials.get({
      publicKey: toRequestOptions(publicKey),
      ...(options.mediation ? { mediation: options.mediation } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    });
    if (!(credential instanceof PublicKeyCredential)) throw new PasskeyError('failed');
    return serializeCredential(credential);
  } catch (error: unknown) {
    if (error instanceof PasskeyError) throw error;
    throw new PasskeyError(isCancellation(error) ? 'cancelled' : 'failed');
  }
}

/** Flujo completo: opciones del servidor, ceremonia WebAuthn y verificación de la aserción. */
export const authenticateWithPasskey = async (options: PasskeyAssertionOptions = {}): Promise<components['schemas']['AuthSession']> => {
  if (!isPasskeySupported()) throw new PasskeyError('unsupported');

  const optionsResponse = await apiClient.POST('/auth/passkey/options', { body: {} });
  if (optionsResponse.error || !optionsResponse.data) throw new PasskeyError('failed');

  const { challengeId, publicKey } = optionsResponse.data;
  const credential = isMockingEnabled ? createMockCredential() : await requestAssertion(publicKey, options);

  const verifyResponse = await apiClient.POST('/auth/passkey/verify', {
    body: { challengeId, credential },
  });
  if (verifyResponse.error || !verifyResponse.data) throw new PasskeyError('failed');

  return verifyResponse.data;
};

async function requestAttestation(publicKey: PasskeyRegistrationPublicKeyOptions): Promise<PasskeyAttestationCredential> {
  if (typeof navigator === 'undefined' || typeof navigator.credentials?.create !== 'function') {
    throw new PasskeyError('unsupported');
  }

  try {
    const credential = await navigator.credentials.create({
      publicKey: toCreationOptions(publicKey),
    });
    if (!(credential instanceof PublicKeyCredential)) throw new PasskeyError('failed');
    return serializeAttestation(credential);
  } catch (error: unknown) {
    if (error instanceof PasskeyError) throw error;
    throw new PasskeyError(isCancellation(error) ? 'cancelled' : 'failed');
  }
}

/** Registra una passkey nueva: opciones, ceremonia de creación y guardado con nombre. */
export const registerPasskey = async (name: string): Promise<Passkey> => {
  if (!isPasskeySupported()) throw new PasskeyError('unsupported');

  const optionsResponse = await apiClient.POST('/auth/passkeys/options', { body: {} });
  if (optionsResponse.error || !optionsResponse.data) throw new PasskeyError('failed');

  const { challengeId, publicKey } = optionsResponse.data;
  const credential = isMockingEnabled ? createMockAttestation() : await requestAttestation(publicKey);

  const createResponse = await apiClient.POST('/auth/passkeys', {
    body: { challengeId, name, credential },
  });
  if (createResponse.error || !createResponse.data) throw new PasskeyError('failed');

  return createResponse.data;
};
