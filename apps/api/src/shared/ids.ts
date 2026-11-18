import { randomBytes } from 'node:crypto';
import { ulid } from 'ulid';

/** Id opaco con prefijo legible (`usr_…`, `tenant_…`, `req_…`), igual que los del contrato. */
export const newId = (prefix: string): string => `${prefix}_${ulid()}`;

/**
 * Id que funciona como secreto de acceso (un carrito o un borrador de checkout anónimo): 128 bits aleatorios, sin parte
 * de tiempo ni orden, así que no se puede adivinar ni enumerar.
 */
export const newOpaqueId = (prefix: string): string => `${prefix}_${randomBytes(16).toString('base64url')}`;
