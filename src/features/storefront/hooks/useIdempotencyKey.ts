import { useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';

/** La clave de idempotencia vive solo en esta sesión del navegador y caduca. */
const KEY_TTL_MS = 2 * 60 * 60 * 1000;

const keyName = (checkoutId: string) => `idempotency-key-${checkoutId}`;
const expiryName = (checkoutId: string) => `${keyName(checkoutId)}:expires`;

export const clearIdempotencyKey = (checkoutId: string): void => {
  try {
    sessionStorage.removeItem(keyName(checkoutId));
    sessionStorage.removeItem(expiryName(checkoutId));
  } catch {
    // Sin almacenamiento disponible: la clave solo vive en memoria.
  }
};

const readOrCreateKey = (checkoutId: string): string => {
  try {
    const stored = sessionStorage.getItem(keyName(checkoutId));
    const expires = Number(sessionStorage.getItem(expiryName(checkoutId)));
    if (stored && Number.isFinite(expires) && expires > Date.now()) return stored;

    const fresh = uuidv4();
    sessionStorage.setItem(keyName(checkoutId), fresh);
    sessionStorage.setItem(expiryName(checkoutId), String(Date.now() + KEY_TTL_MS));
    return fresh;
  } catch {
    return uuidv4();
  }
};

export const useIdempotencyKey = (checkoutId: string) => useMemo(() => readOrCreateKey(checkoutId), [checkoutId]);
