import { createHmac, timingSafeEqual } from 'node:crypto';
import type { BookingAccess } from '../application/ports.js';

const mac = (secret: string, purpose: string, data: string): string => createHmac('sha256', secret).update(`${purpose}:${data}`).digest('base64url');

const same = (a: string, b: string): boolean => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

/**
 * Acceso sin cuenta, sin guardar nada: el token es un HMAC del tipo y el id (repetir la creación da el mismo token) y la
 * sesión es `vencimiento.firma`.
 */
export const createBookingAccess = (secret: string): BookingAccess => {
  const tokenFor: BookingAccess['tokenFor'] = (kind, id) => `${kind === 'booking' ? 'bat' : 'wat'}_${mac(secret, `${kind}-token`, id)}`;
  return {
    tokenFor,
    verifyToken: (kind, id, token) => same(token, tokenFor(kind, id)),
    sessionFor: (kind, id, now, minutes) => {
      const expiresAt = new Date(now.getTime() + minutes * 60_000);
      const expiry = String(expiresAt.getTime());
      return { value: `${expiry}.${mac(secret, `${kind}-session`, `${id}:${expiry}`)}`, expiresAt };
    },
    verifySession: (kind, id, value, now) => {
      if (!value) return false;
      const [expiry = '', signature = ''] = value.split('.');
      return Number(expiry) > now.getTime() && same(signature, mac(secret, `${kind}-session`, `${id}:${expiry}`));
    },
    digest: (value) => mac(secret, 'booking-digest', value),
  };
};
