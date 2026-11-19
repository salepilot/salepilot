import { ApiError, retryAfterOf } from '@/shared/api';
import { t } from '@/shared/i18n';
import { MFA_MAX_ATTEMPTS } from '../session/session.constants';

/** Espera por defecto cuando el servidor responde 429 sin `Retry-After`. */
export const DEFAULT_RETRY_AFTER_SECONDS = 60;

export interface AccessFailure {
  message: string;
  /** Segundos de espera por límite de intentos (429): el formulario se bloquea con cuenta atrás. */
  waitSeconds?: number;
  /** Solo en el paso del código: el intento fue rechazado (401), cuenta para el tope. */
  rejected?: boolean;
}

/**
 * Traduce un fallo del acceso a un mensaje del catálogo. Nunca muestra el texto del servidor y nunca distingue
 * «correo inexistente» de «contraseña incorrecta»: el servidor tampoco lo hace.
 */
export const describeCredentialsFailure = (error: unknown): AccessFailure => {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      const waitSeconds = retryAfterOf(error) ?? DEFAULT_RETRY_AFTER_SECONDS;
      return { message: t('access.errors.rateLimited', { seconds: waitSeconds }), waitSeconds };
    }
    if (error.status === 401 || error.status === 422) return { message: t('access.errors.invalidCredentials') };
    return { message: t('access.errors.generic') };
  }
  return { message: t('access.errors.network') };
};

/** Fallo del paso del código; `attempts` son los intentos ya rechazados antes de este. */
export const describeCodeFailure = (error: unknown, attempts: number): AccessFailure => {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      const waitSeconds = retryAfterOf(error) ?? DEFAULT_RETRY_AFTER_SECONDS;
      return { message: t('access.errors.rateLimited', { seconds: waitSeconds }), waitSeconds };
    }
    if (error.status === 401) {
      const left = MFA_MAX_ATTEMPTS - (attempts + 1);
      return { message: left > 0 ? t('access.errors.invalidCodeLeft', { left }) : t('access.errors.attemptsExhausted'), rejected: true };
    }
    return { message: t('access.errors.generic') };
  }
  return { message: t('access.errors.network') };
};
