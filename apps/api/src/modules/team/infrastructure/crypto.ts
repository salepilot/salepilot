import { createHash, randomBytes } from 'node:crypto';
import type { InviteTokens, SeatPolicy } from '../application/ports.js';

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

/** Valor opaco de 32 bytes para el enlace del correo; en la base solo vive su SHA-256. */
export const createInviteTokens = (): InviteTokens => ({
  create: () => {
    const token = randomBytes(32).toString('base64url');
    return { token, tokenHash: hashToken(token) };
  },
  hash: hashToken,
});

/** Cupo fijo por configuración (PROPUESTA ajustable) hasta que exista el módulo de planes. */
export const createConfigSeatPolicy = (limit: number): SeatPolicy => ({ limitFor: async () => limit });
