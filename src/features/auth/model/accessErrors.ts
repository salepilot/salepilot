import { ApiError } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import type { TranslationKey } from '@/shared/i18n/types';

const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVICE_UNAVAILABLE = 503;
const HTTP_VALIDATION = 422;

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

export interface AccessErrorView {
  message: string;
  /** La sesión de registro venció: hay que volver al paso del correo. */
  restart: boolean;
  /** Segundos que el servidor pide esperar (Retry-After), si los dio. */
  retryAfterSeconds?: number;
}

/** Traduce los códigos del contrato 0.2 a mensajes en español; nunca muestra el texto del servidor. */
export const describeAccessError = (error: unknown, t: Translate, fallbackKey: TranslationKey = 'auth.signupError'): AccessErrorView => {
  const requestIdLabel = t('errors.requestId');
  const view = (key: TranslationKey, restart = false, params?: Record<string, string | number>): AccessErrorView => ({
    message: withRequestId(t(key, params), error, requestIdLabel),
    restart,
  });

  if (!(error instanceof ApiError)) return view(fallbackKey);

  if (error.code === 'AUTH_LAST_METHOD') return view('auth.accessError.lastMethod');
  if (error.code === 'AUTH_PROVIDER_ERROR') return view('auth.accessError.providerFailed');
  if (error.code === 'AUTH_PASSKEY_INVALID') return view('auth.methods.passkeys.createFailed');
  if (error.code === 'AUTH_CODE_INVALID') return view('auth.accessError.codeInvalid');
  if (error.code === 'mfa_already_enabled') return view('auth.twoFactor.alreadyOn');
  if (error.code === 'mfa_not_enabled') return view('auth.twoFactor.notEnabled');
  if (error.code === 'AUTH_SIGNUP_SESSION_EXPIRED') return view('auth.accessError.sessionExpired', true);
  if (error.code === 'CAPTCHA_FAILED') return view('auth.accessError.captcha');
  if (error.code === 'AUTH_CODE_UNAVAILABLE' || error.status === HTTP_SERVICE_UNAVAILABLE) return view('auth.accessError.codeUnavailable');
  if (error.code === 'AUTH_RATE_LIMITED' || error.status === HTTP_TOO_MANY_REQUESTS) {
    const seconds = error.retryAfterSeconds;
    const base = seconds === undefined ? view('auth.accessError.rateLimitedNoTime') : view('auth.accessError.rateLimited', false, { seconds });
    return seconds === undefined ? base : { ...base, retryAfterSeconds: seconds };
  }
  if (error.status === HTTP_VALIDATION) return view('auth.verifyDataError');
  return view(fallbackKey);
};
