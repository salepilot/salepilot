import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { CodeCrypto } from '../application/otpPorts.js';
import { OTP_POLICY } from '../domain/otpPolicy.js';

/**
 * Los códigos de 6 dígitos solo tienen un millón de valores: se guardan con HMAC-SHA256 y un secreto del
 * servidor, ligados al correo y al propósito, para que un volcado de la base no los revele ni se reutilicen.
 */
export const createCodeCrypto = (secret: string): CodeCrypto => {
  const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
  return {
    generateCode: () => String(randomInt(0, 10 ** OTP_POLICY.codeLength)).padStart(OTP_POLICY.codeLength, '0'),
    hashCode: (email, purpose, code) => createHmac('sha256', secret).update(`${purpose}:${email}:${code}`).digest('hex'),
    generateResetToken: () => {
      const token = `rtok_${randomBytes(32).toString('base64url')}`;
      return { token, tokenHash: sha256(token) };
    },
    hashResetToken: sha256,
    equals: (a, b) => {
      const left = Buffer.from(a);
      const right = Buffer.from(b);
      return left.length === right.length && timingSafeEqual(left, right);
    },
  };
};
