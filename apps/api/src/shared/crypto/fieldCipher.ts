import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { AppError, ERROR_CODES } from '../errors.js';

/**
 * Cifrado por campo para secretos de los negocios (llaves de pasarelas, tokens de OAuth, credenciales de
 * transportadoras y facturación). AES-256-GCM con una llave distinta por negocio derivada de la llave maestra
 * (HKDF-SHA256, `info = tenantId`): conocer la llave de un negocio no revela la de otro. El campo y el negocio
 * viajan como datos autenticados (AAD): un valor cifrado no se puede copiar a otro campo ni a otro negocio.
 *
 * Formato: `v1.{idLlave}.{iv}.{cifrado}.{etiqueta}` en base64url. El `idLlave` permite rotar la llave maestra
 * sin perder lo guardado: se descifra con la llave del id y se vuelve a cifrar con la vigente al leer.
 */
export interface FieldContext {
  tenantId: string;
  /** Nombre estable del campo (`wompi.privateKey`, `meta.accessToken`…). Cambiarlo deja ilegible lo guardado. */
  field: string;
}

export interface FieldCipher {
  encrypt(context: FieldContext, plaintext: string): string;
  decrypt(context: FieldContext, payload: string): string;
  /** `true` si el valor se cifró con una llave anterior a la vigente y conviene volver a cifrarlo. */
  needsRotation(payload: string): boolean;
}

export interface CipherKeys {
  currentId: string;
  /** Llaves de 32 bytes por id; incluye la vigente y las anteriores que aún se necesitan para leer. */
  keys: ReadonlyMap<string, Buffer>;
}

const VERSION = 'v1';
const KEY_BYTES = 32;
const IV_BYTES = 12;

const unavailable = (): AppError =>
  new AppError(503, ERROR_CODES.unavailable, 'El cifrado de datos no está configurado en este entorno.');

const derive = (master: Buffer, tenantId: string): Buffer =>
  Buffer.from(hkdfSync('sha256', master, Buffer.from('salepilot.field-cipher.v1'), Buffer.from(tenantId, 'utf8'), KEY_BYTES));

const aad = (context: FieldContext): Buffer => Buffer.from(`${context.tenantId}\u0000${context.field}`, 'utf8');

export const createFieldCipher = (config: CipherKeys): FieldCipher => {
  const current = config.keys.get(config.currentId);
  if (!current || current.length !== KEY_BYTES) {
    throw new Error('La llave maestra de cifrado debe ser de 32 bytes.');
  }
  for (const key of config.keys.values()) {
    if (key.length !== KEY_BYTES) {
      throw new Error('Toda llave de cifrado debe ser de 32 bytes.');
    }
  }

  return {
    encrypt: (context, plaintext) => {
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv('aes-256-gcm', derive(current, context.tenantId), iv);
      cipher.setAAD(aad(context));
      const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
      return [VERSION, config.currentId, iv.toString('base64url'), body.toString('base64url'), cipher.getAuthTag().toString('base64url')].join('.');
    },

    decrypt: (context, payload) => {
      const [version, keyId, iv, body, tag] = payload.split('.');
      const master = keyId === undefined ? undefined : config.keys.get(keyId);
      if (version !== VERSION || !master || iv === undefined || body === undefined || tag === undefined) {
        throw new Error('Valor cifrado no válido.');
      }
      const decipher = createDecipheriv('aes-256-gcm', derive(master, context.tenantId), Buffer.from(iv, 'base64url'));
      decipher.setAAD(aad(context));
      decipher.setAuthTag(Buffer.from(tag, 'base64url'));
      // Si el valor se alteró o es de otro negocio o campo, `final()` lanza: nunca devuelve basura.
      return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8');
    },

    needsRotation: (payload) => payload.split('.')[1] !== config.currentId,
  };
};

/** Sin llave configurada (desarrollo): quien intente cifrar o descifrar recibe un 503 claro, nunca un cifrado débil. */
export const createUnavailableFieldCipher = (): FieldCipher => ({
  encrypt: () => {
    throw unavailable();
  },
  decrypt: () => {
    throw unavailable();
  },
  needsRotation: () => false,
});
