import { createHash, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { importPKCS8, importSPKI, jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import { newId } from '../../../shared/ids.js';
import type { AccessTokenService, PasswordHasher, RefreshTokenFactory } from '../application/ports.js';
import { ROLES } from '../domain/types.js';

/** argon2id con los parámetros mínimos recomendados por OWASP (19 MiB, 2 pasadas, 1 hilo). */
const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string): Promise<string> => hash(password, ARGON2_OPTIONS);

export const createPasswordHasher = async (): Promise<PasswordHasher> => {
  const dummyHash = await hashPassword(randomBytes(16).toString('hex'));
  return {
    hash: hashPassword,
    verify: async (storedHash, password) => {
      try {
        return await verify(storedHash, password);
      } catch {
        return false;
      }
    },
    verifyAgainstDummy: async (password) => {
      await verify(dummyHash, password).catch(() => false);
    },
  };
};

export const createRefreshTokenFactory = (): RefreshTokenFactory => {
  const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
  return {
    create: () => {
      const token = randomBytes(32).toString('base64url');
      return { token, tokenHash: hashToken(token) };
    },
    hash: hashToken,
  };
};

const claimsSchema = z.object({
  sub: z.string().min(1),
  tid: z.string().min(1),
  role: z.enum(ROLES),
});

export interface AccessTokenConfig {
  privateKeyPem: string;
  publicKeyPem: string;
  issuer: string;
  ttlSeconds: number;
}

/** En variables de entorno los saltos de línea del PEM suelen llegar como `\n` literales. */
const normalizePem = (pem: string): string => pem.replace(/\\n/g, '\n');

/** A quién va dirigido el access token: otro consumidor futuro de la misma llave no lo aceptará. */
const PANEL_AUDIENCE = 'salepilot-panel';

/** JWT firmado con EdDSA (clave asimétrica): solo el API firma; quien verifica necesita únicamente la pública. */
export const createAccessTokenService = async (config: AccessTokenConfig): Promise<AccessTokenService> => {
  const privateKey = await importPKCS8(normalizePem(config.privateKeyPem), 'EdDSA');
  const publicKey = await importSPKI(normalizePem(config.publicKeyPem), 'EdDSA');

  return {
    issue: async (context) => ({
      token: await new SignJWT({ tid: context.tenantId, role: context.role })
        .setProtectedHeader({ alg: 'EdDSA', typ: 'JWT' })
        .setSubject(context.userId)
        .setIssuer(config.issuer)
        .setAudience(PANEL_AUDIENCE)
        .setJti(newId('jti'))
        .setIssuedAt()
        .setExpirationTime(`${config.ttlSeconds}s`)
        .sign(privateKey),
      expiresIn: config.ttlSeconds,
    }),
    verify: async (token) => {
      try {
        const { payload } = await jwtVerify(token, publicKey, { issuer: config.issuer, audience: PANEL_AUDIENCE, algorithms: ['EdDSA'] });
        const claims = claimsSchema.parse(payload);
        return { userId: claims.sub, tenantId: claims.tid, role: claims.role };
      } catch {
        return null;
      }
    },
  };
};
