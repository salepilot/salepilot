import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { CodeCrypto } from '../application/otpPorts.js';
import { OTP_POLICY } from '../domain/otpPolicy.js';

/**
 * Los códigos de 6 dígitos solo tienen un millón de valores: se guardan con HMAC-SHA256 y un secreto del
 * servidor, ligados al correo y al propósito, para que un volcado de la base no los revele ni se reutilicen.
 */
export const createCodeCrypto = (secret: string): CodeCrypto => {
  const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
  const sign = (payload: string): string => createHmac('sha256', secret).update(`reauth:${payload}`).digest('base64url');
  return {
    generateCode: () => String(randomInt(0, 10 ** OTP_POLICY.codeLength)).padStart(OTP_POLICY.codeLength, '0'),
    hashCode: (email, purpose, code) => createHmac('sha256', secret).update(`${purpose}:${email}:${code}`).digest('hex'),
    generateResetToken: () => {
      const token = `rtok_${randomBytes(32).toString('base64url')}`;
      return { token, tokenHash: sha256(token) };
    },
    hashResetToken: sha256,
    signReauth: (userId, expiresAtMs) => {
      const payload = `${userId}.${expiresAtMs}`;
      return `rau_${payload}.${sign(payload)}`;
    },
    verifyReauth: (token, nowMs) => {
      if (!token.startsWith('rau_')) return null;
      const body = token.slice(4);
      const cut = body.lastIndexOf('.');
      if (cut <= 0) return null;
      const payload = body.slice(0, cut);
      const left = Buffer.from(body.slice(cut + 1));
      const right = Buffer.from(sign(payload));
      if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
      const split = payload.lastIndexOf('.');
      const userId = payload.slice(0, split);
      const expiresAtMs = Number(payload.slice(split + 1));
      return userId !== '' && Number.isFinite(expiresAtMs) && expiresAtMs > nowMs ? userId : null;
    },
    equals: (a, b) => {
      const left = Buffer.from(a);
      const right = Buffer.from(b);
      return left.length === right.length && timingSafeEqual(left, right);
    },
  };
};
