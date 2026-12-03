import { createHmac, randomBytes } from 'node:crypto';
import qrcode from 'qrcode-generator';
import { base32Encode, generateTotpSecret, otpauthUri, verifyTotp } from '../../../shared/crypto/totp.js';
import type { MfaCrypto } from '../application/mfaPorts.js';

/** 10 caracteres base32 = 50 bits por código. */
const CODE_LENGTH = 10;
const HALF = CODE_LENGTH / 2;

const newRecoveryCode = (): string => {
  const raw = base32Encode(randomBytes(7)).slice(0, CODE_LENGTH);
  return `${raw.slice(0, HALF)}-${raw.slice(HALF)}`;
};

const normalize = (code: string): string => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const createMfaCrypto = (secret: string): MfaCrypto => ({
  generateSecret: generateTotpSecret,
  verifyTotp,
  otpauthUri,
  qrDataUri: (text) => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const svg = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
    return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
  },
  generateRecoveryCodes: (count) => Array.from({ length: count }, newRecoveryCode),
  hashRecoveryCode: (userId, code) => createHmac('sha256', secret).update(`mfa-recovery\u0000${userId}\u0000${normalize(code)}`).digest('hex'),
});
