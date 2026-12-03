import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** TOTP (RFC 6238) con HMAC-SHA1, 6 dígitos y 30 s: lo que entienden Google Authenticator, 1Password y similares. */
const DIGITS = 6;
export const TOTP_PERIOD_SECONDS = 30;

/** Pasos aceptados antes y después del actual, por desfase del reloj del teléfono. */
export interface TotpWindow {
  past: number;
  future: number;
}

const DEFAULT_WINDOW: TotpWindow = { past: 1, future: 1 };
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const base32Encode = (bytes: Buffer): string => {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32[(value << (5 - bits)) & 31];
  }
  return out;
};

export const base32Decode = (text: string): Buffer | null => {
  const clean = text.replace(/=+$/, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const index = BASE32.indexOf(char);
    if (index < 0) {
      return null;
    }
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
};

/** Secreto nuevo de 160 bits en base32. */
export const generateTotpSecret = (): string => base32Encode(randomBytes(20));

const hotp = (key: Buffer, counter: number): string => {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', key).update(message).digest();
  const offset = (digest[digest.length - 1] ?? 0) & 0x0f;
  const binary =
    (((digest[offset] ?? 0) & 0x7f) << 24) |
    (((digest[offset + 1] ?? 0) & 0xff) << 16) |
    (((digest[offset + 2] ?? 0) & 0xff) << 8) |
    ((digest[offset + 3] ?? 0) & 0xff);
  return String(binary % 10 ** DIGITS).padStart(DIGITS, '0');
};

export const totpStepAt = (now: Date): number => Math.floor(now.getTime() / 1000 / TOTP_PERIOD_SECONDS);

/** Código vigente para un instante (lo usan las pruebas y el script de alta). */
export const totpCodeAt = (secret: string, now: Date): string | null => {
  const key = base32Decode(secret);
  return key === null ? null : hotp(key, totpStepAt(now));
};

const sameCode = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Verifica el código en la ventana de tolerancia y devuelve el paso que coincidió (para impedir su reutilización),
 * o `null` si no coincide. Recorre siempre todos los pasos para no filtrar cuál acertó por el tiempo.
 */
export const verifyTotp = (secret: string, code: string, now: Date, window: TotpWindow = DEFAULT_WINDOW): number | null => {
  const key = base32Decode(secret);
  if (key === null || !/^[0-9]{6}$/.test(code)) {
    return null;
  }
  const current = totpStepAt(now);
  let matched: number | null = null;
  for (let step = current - window.past; step <= current + window.future; step += 1) {
    if (sameCode(hotp(key, step), code) && matched === null) {
      matched = step;
    }
  }
  return matched;
};

/** Dirección `otpauth://` para el código QR de enrolamiento. */
export const otpauthUri = (issuer: string, account: string, secret: string): string =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=${DIGITS}&period=${TOTP_PERIOD_SECONDS}`;
