import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IdentityCrypto } from '../application/identityPorts.js';

export const createIdentityCrypto = (): IdentityCrypto => ({
  random: () => randomBytes(32).toString('base64url'),
  sha256: (value) => createHash('sha256').update(value).digest('hex'),
  pkceChallenge: (verifier) => createHash('sha256').update(verifier).digest('base64url'),
  equals: (a, b) => {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
  },
});
