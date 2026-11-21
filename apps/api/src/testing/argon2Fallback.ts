import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/**
 * Sustituto de `@node-rs/argon2` SOLO para las pruebas, cuando el binario nativo no se puede cargar en el equipo
 * (p. ej. Windows sin el runtime de Visual C++). `vitest.config.ts` lo activa solo si falla `require('@node-rs/argon2')`;
 * el CI y la producción usan argon2id real. Mismo contrato (`hash` y `verify`), con scrypt de `node:crypto`.
 */
const KEY_LENGTH = 32;
const PREFIX = '$scrypt-test$';

const derive = (password: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, { N: 1024 }, (error, key) => (error ? reject(error) : resolve(key)));
  });

export const hash = async (password: string, _options?: unknown): Promise<string> => {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${PREFIX}${salt.toString('base64')}$${key.toString('base64')}`;
};

export const verify = async (stored: string, password: string): Promise<boolean> => {
  if (!stored.startsWith(PREFIX)) throw new Error('Formato de hash no válido.');
  const [saltPart, keyPart] = stored.slice(PREFIX.length).split('$');
  if (!saltPart || !keyPart) throw new Error('Formato de hash no válido.');
  const expected = Buffer.from(keyPart, 'base64');
  const actual = await derive(password, Buffer.from(saltPart, 'base64'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};
