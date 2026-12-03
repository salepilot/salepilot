import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  CredentialDescriptor,
  LoginOptions,
  RegistrationOptions,
  WebAuthnPort,
} from '../application/identityPorts.js';

export interface WebAuthnOptions {
  rpId: string;
  rpName: string;
  /** Orígenes del panel desde los que se acepta una ceremonia. */
  origins: readonly string[];
  userVerification: 'required' | 'preferred' | 'discouraged';
  timeoutMs: number;
}

const ALLOWED_TRANSPORTS = ['usb', 'nfc', 'ble', 'internal', 'hybrid'] as const;
type ContractTransport = (typeof ALLOWED_TRANSPORTS)[number];

/** El contrato solo conoce cinco transportes; el resto se descarta en lugar de romper la respuesta. */
const toContractTransports = (transports: readonly string[] | undefined): ContractTransport[] =>
  ALLOWED_TRANSPORTS.filter((candidate) => transports?.includes(candidate));

const toDescriptors = (credentials: readonly CredentialDescriptor[]): Array<{ type: 'public-key'; id: string; transports: ContractTransport[] }> =>
  credentials.map((credential) => ({
    type: 'public-key' as const,
    id: credential.id,
    transports: toContractTransports(credential.transports),
  }));

/** Los dos algoritmos que pide el contrato de ejemplo (ES256 y RS256); EdDSA queda fuera hasta validarlo. */
const SUPPORTED_ALGORITHMS = [-7, -257];

/**
 * WebAuthn sobre `@simplewebauthn/server`. Implementada, sin validar contra navegadores ni autenticadores reales.
 * Cada respuesta se arma campo por campo con la forma del contrato: nada de la librería sale sin revisar.
 */
export const createSimpleWebAuthn = (options: WebAuthnOptions): WebAuthnPort => {
  const requireUserVerification = options.userVerification === 'required';

  return {
    registrationOptions: async ({ userId, email, displayName, exclude }): Promise<RegistrationOptions> => {
      const result = await generateRegistrationOptions({
        rpName: options.rpName,
        rpID: options.rpId,
        userName: email,
        userDisplayName: displayName,
        // El id de la persona en WebAuthn es el de la cuenta, opaco y sin datos personales.
        userID: new TextEncoder().encode(userId),
        timeout: options.timeoutMs,
        attestationType: 'none',
        excludeCredentials: exclude.map((credential) => ({ id: credential.id, transports: credential.transports })),
        authenticatorSelection: { residentKey: 'required', userVerification: options.userVerification },
        supportedAlgorithmIDs: SUPPORTED_ALGORITHMS,
      });
      return {
        challenge: result.challenge,
        rp: { id: options.rpId, name: options.rpName },
        user: { id: result.user.id, name: result.user.name, displayName: result.user.displayName },
        pubKeyCredParams: result.pubKeyCredParams.flatMap((param) => (param.alg === -7 || param.alg === -257 ? [{ type: 'public-key' as const, alg: param.alg }] : [])),
        timeout: options.timeoutMs,
        attestation: 'none',
        authenticatorSelection: { residentKey: 'required', userVerification: options.userVerification },
        excludeCredentials: toDescriptors(exclude),
      };
    },

    verifyRegistration: async ({ challenge, credential }) => {
      try {
        const verified = await verifyRegistrationResponse({
          response: {
            id: credential.id,
            rawId: credential.rawId,
            type: credential.type,
            response: {
              clientDataJSON: credential.response.clientDataJSON,
              attestationObject: credential.response.attestationObject,
              transports: credential.response.transports,
            },
            clientExtensionResults: {},
            authenticatorAttachment: credential.authenticatorAttachment,
          },
          expectedChallenge: challenge,
          expectedOrigin: [...options.origins],
          expectedRPID: options.rpId,
          requireUserVerification,
          supportedAlgorithmIDs: SUPPORTED_ALGORITHMS,
        });
        if (!verified.verified) {
          return null;
        }
        const { credential: created } = verified.registrationInfo;
        return {
          credentialId: created.id,
          publicKey: created.publicKey,
          counter: created.counter,
          transports: created.transports ?? credential.response.transports ?? [],
        };
      } catch {
        return null;
      }
    },

    authenticationOptions: async ({ allow }): Promise<LoginOptions> => {
      const result = await generateAuthenticationOptions({
        rpID: options.rpId,
        timeout: options.timeoutMs,
        userVerification: options.userVerification,
        allowCredentials: allow.length === 0 ? undefined : allow.map((credential) => ({ id: credential.id, transports: credential.transports })),
      });
      return {
        challenge: result.challenge,
        rpId: options.rpId,
        timeout: options.timeoutMs,
        userVerification: options.userVerification,
        ...(allow.length === 0 ? {} : { allowCredentials: toDescriptors(allow) }),
      };
    },

    verifyAuthentication: async ({ challenge, credential, stored }) => {
      try {
        const assertion = credential;
        const verified = await verifyAuthenticationResponse({
          response: {
            id: assertion.id,
            rawId: assertion.rawId,
            type: assertion.type,
            response: {
              clientDataJSON: assertion.response.clientDataJSON,
              authenticatorData: assertion.response.authenticatorData,
              signature: assertion.response.signature,
              userHandle: assertion.response.userHandle ?? undefined,
            },
            clientExtensionResults: {},
            authenticatorAttachment: assertion.authenticatorAttachment,
          },
          expectedChallenge: challenge,
          expectedOrigin: [...options.origins],
          expectedRPID: options.rpId,
          credential: {
            id: stored.credentialId,
            publicKey: stored.publicKey,
            counter: stored.counter,
            transports: stored.transports,
          },
          requireUserVerification,
        });
        // La librería ya rechaza un contador que retrocede (cuando alguno de los dos es mayor que 0).
        return verified.verified
          ? { newCounter: verified.authenticationInfo.newCounter, userVerified: verified.authenticationInfo.userVerified }
          : null;
      } catch {
        return null;
      }
    },
  };
};
