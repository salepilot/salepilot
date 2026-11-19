import { parsePreviousKeys, type AppConfig } from '../../config/env.js';
import { createFieldCipher, createUnavailableFieldCipher, type FieldCipher } from '../../shared/crypto/fieldCipher.js';

/**
 * Cifrado por campo según la configuración: la llave vigente (`ENCRYPTION_MASTER_KEY`, id `ENCRYPTION_KEY_ID`) y las
 * anteriores para poder leer lo que se cifró antes de rotar. Sin llave (solo desarrollo y pruebas) devuelve un cifrador
 * que responde 503 al usarlo; producción exige la llave al arrancar. Lo conectarán los módulos de pagos, canales e
 * integraciones desde `compose.ts`.
 */
export const createFieldCipherFromConfig = (
  config: Pick<AppConfig, 'ENCRYPTION_MASTER_KEY' | 'ENCRYPTION_KEY_ID' | 'ENCRYPTION_PREVIOUS_KEYS'>,
): FieldCipher => {
  if (config.ENCRYPTION_MASTER_KEY === undefined) {
    return createUnavailableFieldCipher();
  }
  const keys = new Map<string, Buffer>([[config.ENCRYPTION_KEY_ID, Buffer.from(config.ENCRYPTION_MASTER_KEY, 'base64')]]);
  for (const [id, key] of parsePreviousKeys(config.ENCRYPTION_PREVIOUS_KEYS, config.ENCRYPTION_KEY_ID) ?? []) {
    keys.set(id, Buffer.from(key, 'base64'));
  }
  return createFieldCipher({ currentId: config.ENCRYPTION_KEY_ID, keys });
};
