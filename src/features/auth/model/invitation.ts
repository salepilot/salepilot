import { ApiError } from '@/shared/api';

/**
 * Estado de navegación que lleva el token de una invitación del equipo entre pantallas (aceptar, registro, acceso).
 * Vive solo en memoria del router: el token no se guarda en el almacenamiento del navegador.
 */
export const INVITATION_STATE_KEY = 'invitationToken';

/** El contrato limita el token a 200 caracteres (`invitationToken` de POST /team/invitations/accept). */
const INVITATION_TOKEN_MAX = 200;

/** Parámetro del enlace del correo de invitación (`/accept-invitation?token=`). */
export const INVITATION_QUERY_PARAM = 'token';

/** Campo que el servidor marca en el 422 de `POST /auth/signup/complete` cuando la invitación no sirve. */
const INVITATION_FIELD = 'invitationToken';

const HTTP_NOT_FOUND = 404;
const HTTP_VALIDATION = 422;

export const isInvitationToken = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= INVITATION_TOKEN_MAX;

/** Token que dejó la navegación anterior, si lo hay. */
export const readInvitationToken = (state: unknown): string | null => {
  if (typeof state !== 'object' || state === null || !(INVITATION_STATE_KEY in state)) return null;
  const token = state[INVITATION_STATE_KEY];
  return isInvitationToken(token) ? token : null;
};

export const invitationState = (token: string): Record<string, string> => ({ [INVITATION_STATE_KEY]: token });

/** 404 al aceptar: invitación desconocida, vencida, revocada, usada o de otro correo (el servidor no distingue). */
export const isInvalidInvitationError = (error: unknown): boolean =>
  error instanceof ApiError && error.status === HTTP_NOT_FOUND;

/** 409 `already_member`: la persona ya pertenece a ese negocio. */
export const isAlreadyMemberError = (error: unknown): boolean => error instanceof ApiError && error.code === 'already_member';

/** 422 sobre el token en el alta: el correo verificado no es el invitado, o la invitación ya no vale. */
export const isInvitationFieldError = (error: unknown): boolean =>
  error instanceof ApiError && error.status === HTTP_VALIDATION && error.details?.field === INVITATION_FIELD;
