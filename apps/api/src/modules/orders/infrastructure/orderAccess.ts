import { createHmac, timingSafeEqual } from 'node:crypto';
import type { OrderAccess } from '../application/ports.js';
import { ORDER_LIMITS } from '../domain/rules.js';

const mac = (secret: string, purpose: string, data: string): string => createHmac('sha256', secret).update(`${purpose}:${data}`).digest('base64url');

const same = (a: string, b: string): boolean => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

/**
 * Acceso sin cuenta a un pedido, sin guardar nada: el token es un HMAC del id del pedido (así repetir `completeCheckout` da
 * el mismo token) y la sesión es `vencimiento.firma`, también firmada. El secreto es el que ya protege los códigos de acceso.
 */
export const createOrderAccess = (secret: string): OrderAccess => ({
  tokenFor: (orderId) => `oat_${mac(secret, 'order-token', orderId)}`,

  verifyToken: (orderId, token) => same(token, `oat_${mac(secret, 'order-token', orderId)}`),

  sessionFor: (orderId, now) => {
    const expiresAt = new Date(now.getTime() + ORDER_LIMITS.accessSessionMinutes * 60_000);
    const expiry = String(expiresAt.getTime());
    return { value: `${expiry}.${mac(secret, 'order-session', `${orderId}:${expiry}`)}`, expiresAt };
  },

  verifySession: (orderId, value, now) => {
    if (!value) return false;
    const [expiry = '', signature = ''] = value.split('.');
    return Number(expiry) > now.getTime() && same(signature, mac(secret, 'order-session', `${orderId}:${expiry}`));
  },
});
