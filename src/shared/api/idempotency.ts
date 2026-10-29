import { v4 as uuidv4 } from 'uuid';

/** Clave nueva para un intento de operación que no debe duplicarse (cobros, cambios de plan). */
export const newIdempotencyKey = (): string => uuidv4();
