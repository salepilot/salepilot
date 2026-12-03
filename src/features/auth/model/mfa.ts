import { z } from 'zod';
import { ApiError, type components } from '@/shared/api';
import type { TranslationKey } from '@/shared/i18n';
import { describeAccessError } from './accessErrors';
import { env } from '@/shared/config/env';

/** Bandera de entorno: muestra la administración de la verificación en dos pasos. El paso del acceso no depende de ella: lo pide el servidor. */
export const isTwoFactorAuthEnabled = (): boolean => env.VITE_AUTH_2FA_ENABLED;

export type MfaChallenge = components['schemas']['MfaChallengeRequired'];

/** Lo que presenta la persona: el código de la app o uno de recuperación. */
export type FactorProof = { code: string } | { recoveryCode: string };

/** La respuesta de un acceso es la sesión o el reto del segundo paso (202). */
export const isMfaChallenge = (value: object): value is MfaChallenge => 'mfaRequired' in value;

export const RECOVERY_CODE_MIN = 10;
export const RECOVERY_CODE_MAX = 20;
/** Con estos códigos o menos se avisa que conviene generar nuevos. PROPUESTA (ajustable). */
export const RECOVERY_CODES_LOW = 3;

export const createRecoveryCodeSchema = (message: string) =>
  z.object({ recoveryCode: z.string().trim().min(RECOVERY_CODE_MIN, message).max(RECOVERY_CODE_MAX, message) });

export type RecoveryCodeValues = { recoveryCode: string };

/** Mensaje de un fallo del segundo paso. Un 503 aquí no tiene que ver con el envío de códigos por correo. */
export const describeMfaError = (error: unknown, t: Parameters<typeof describeAccessError>[1], invalidKey: TranslationKey, fallbackKey: TranslationKey): string => {
  if (error instanceof ApiError && error.code === 'AUTH_CODE_INVALID') return t(invalidKey);
  if (error instanceof ApiError && error.status === 503) return t('auth.twoFactor.unavailable');
  return describeAccessError(error, t, fallbackKey).message;
};

/** Marca de navegación para abrir el acceso en el segundo paso tras volver de Google. No lleva datos de nadie. */
const MFA_RESUME_KEY = 'mfaResume';
export const mfaResumeState = { [MFA_RESUME_KEY]: true } as const;

export const isMfaResume = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && MFA_RESUME_KEY in state && state[MFA_RESUME_KEY] === true;
