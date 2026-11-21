import { cpAccessClaimsSchema } from '@salepilot/auth-rbac';
import { importPKCS8, importSPKI, jwtVerify, SignJWT } from 'jose';
import { newId } from '../../../shared/ids.js';
import type { CpAccessTokens } from '../application/ports.js';

const normalizePem = (pem: string): string => pem.replace(/\\n/g, '\n');

/**
 * Access token del Control Plane: misma firma EdDSA que el panel pero con emisor propio (`<issuer>:cp`) y audiencia `cp`.
 * Un token del panel no pasa aquí (otro emisor y sin `aud`) y uno de aquí no pasa en el panel (otro emisor y sin `tid`).
 * Solo se emite tras el segundo factor, por eso `mfa: true` va siempre.
 */
export interface CpTokenConfig {
  privateKeyPem: string;
  publicKeyPem: string;
  issuer: string;
  ttlSeconds: number;
}

export const createCpAccessTokens = async (config: CpTokenConfig): Promise<CpAccessTokens> => {
  const privateKey = await importPKCS8(normalizePem(config.privateKeyPem), 'EdDSA');
  const publicKey = await importSPKI(normalizePem(config.publicKeyPem), 'EdDSA');
  const issuer = `${config.issuer}:cp`;

  return {
    issue: async (account) => ({
      token: await new SignJWT({ role: account.role, mfa: true })
        .setProtectedHeader({ alg: 'EdDSA', typ: 'JWT' })
        .setSubject(account.id)
        .setIssuer(issuer)
        .setAudience('cp')
        .setJti(newId('jti'))
        .setIssuedAt()
        .setExpirationTime(`${config.ttlSeconds}s`)
        .sign(privateKey),
      expiresIn: config.ttlSeconds,
    }),
    verify: async (token) => {
      try {
        const { payload } = await jwtVerify(token, publicKey, { issuer, audience: 'cp', algorithms: ['EdDSA'] });
        const parsed = cpAccessClaimsSchema.safeParse(payload);
        return parsed.success ? parsed.data : null;
      } catch {
        return null;
      }
    },
  };
};
