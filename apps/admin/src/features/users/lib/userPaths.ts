import { CP_PATHS } from '@/app/router/routes.constants';

/** Ficha de una persona. El identificador va codificado: nunca se concatena crudo en la dirección. */
export const userPath = (userId: string): string => `${CP_PATHS.users}/${encodeURIComponent(userId)}`;
