import { ApiError } from '@/shared/api';

/**
 * El servidor rechazó la solicitud y no creó nada: el siguiente intento es otro y pide otra clave de idempotencia. Un
 * tiempo de espera, un límite o un 5xx no dicen si la reserva quedó creada.
 */
export const isDefinitiveRejection = (error: unknown): boolean =>
  error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429;
