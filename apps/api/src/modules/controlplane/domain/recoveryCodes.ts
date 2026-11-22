import { createHash, randomInt } from 'node:crypto';

/**
 * Códigos de recuperación del segundo factor: `XXXXX-XXXXX` con el alfabeto Crockford base32 (sin I, L, O ni U), es
 * decir 10 símbolos × 5 bits = 50 bits aleatorios. Se muestran una sola vez; la base guarda solo su SHA-256.
 */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const GROUP = 5;
const SYMBOLS = GROUP * 2;

/** Un código nuevo con el generador criptográfico (`randomInt` es uniforme, sin sesgo de módulo). */
const generateOne = (): string => {
  let raw = '';
  for (let i = 0; i < SYMBOLS; i += 1) {
    raw += CROCKFORD[randomInt(CROCKFORD.length)];
  }
  return `${raw.slice(0, GROUP)}-${raw.slice(GROUP)}`;
};

/** `count` códigos distintos. */
export const generateRecoveryCodes = (count: number): string[] => {
  const codes = new Set<string>();
  while (codes.size < count) {
    codes.add(generateOne());
  }
  return [...codes];
};

/**
 * Forma canónica de lo que escribe la persona: sin espacios ni guion, en mayúsculas y con las equivalencias de Crockford
 * (I y L → 1, O → 0). `null` si no tiene la forma de un código de recuperación.
 */
export const normalizeRecoveryCode = (input: string): string | null => {
  const clean = input
    .replace(/[\s-]/g, '')
    .toUpperCase()
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0');
  if (clean.length !== SYMBOLS || [...clean].some((char) => !CROCKFORD.includes(char))) {
    return null;
  }
  return `${clean.slice(0, GROUP)}-${clean.slice(GROUP)}`;
};

/** SHA-256 del código canónico. Basta un hash rápido: el código tiene 50 bits aleatorios y el intento está limitado. */
export const hashRecoveryCode = (canonical: string): string => createHash('sha256').update(canonical).digest('hex');

/** Un código TOTP son 6 dígitos; cualquier otra cosa se trata como código de recuperación. */
export const isTotpCode = (code: string): boolean => /^[0-9]{6}$/.test(code);
