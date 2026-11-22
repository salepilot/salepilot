import {
  CLIENT_HEADERS,
  cpClient,
  cpLoginResponseSchema,
  cpMfaEnrolledSessionSchema,
  cpMfaEnrollmentSchema,
  cpMfaVerifySessionSchema,
  cpRecoveryCodesSchema,
  setAccessToken,
  type CpLoginResponse,
  type CpMfaEnrollment,
  type CpSession,
} from '@/shared/api';

/** Paso 1: correo y contraseña. El servidor siempre exige segundo factor y no revela si el correo existe. */
export const requestLogin = async (input: { email: string; password: string }): Promise<CpLoginResponse> => {
  const { data } = await cpClient.POST('/cp/auth/login', { params: { header: CLIENT_HEADERS }, body: input });
  return cpLoginResponseSchema.parse(data);
};

/**
 * Paso 2: código TOTP o de recuperación. El refresh llega en una cookie HttpOnly; el access token queda solo en memoria.
 * Los códigos que quedan (`recoveryCodesRemaining`) pasan a la cuenta: es la única fuente que lee el aviso del inicio.
 */
export const requestMfaVerify = async (input: { mfaToken: string; code: string }): Promise<CpSession> => {
  const { data } = await cpClient.POST('/cp/auth/mfa/verify', { params: { header: CLIENT_HEADERS }, body: input });
  const session = cpMfaVerifySessionSchema.parse(data);
  setAccessToken(session.accessToken);
  return {
    accessToken: session.accessToken,
    expiresIn: session.expiresIn,
    account: { ...session.account, recoveryCodesRemaining: session.recoveryCodesRemaining },
  };
};

/** Alta del segundo factor: secreto propuesto para el reto `enroll` (el mismo si se repite con el mismo reto). */
export const requestMfaEnrollStart = async (mfaToken: string): Promise<CpMfaEnrollment> => {
  const { data } = await cpClient.POST('/cp/auth/mfa/enroll/start', { params: { header: CLIENT_HEADERS }, body: { mfaToken } });
  return cpMfaEnrollmentSchema.parse(data);
};

export interface EnrolledSession {
  session: CpSession;
  /** Códigos de recuperación: se muestran una vez y solo viven en el estado local de la pantalla. */
  recoveryCodes: string[];
}

/** Confirma el alta con un código de la app: activa el TOTP, abre la sesión y devuelve los códigos de recuperación. */
export const requestMfaEnrollConfirm = async (input: { mfaToken: string; code: string }): Promise<EnrolledSession> => {
  const { data } = await cpClient.POST('/cp/auth/mfa/enroll/confirm', { params: { header: CLIENT_HEADERS }, body: input });
  const parsed = cpMfaEnrolledSessionSchema.parse(data);
  setAccessToken(parsed.accessToken);
  return {
    session: {
      accessToken: parsed.accessToken,
      expiresIn: parsed.expiresIn,
      account: { ...parsed.account, recoveryCodesRemaining: parsed.recoveryCodes.length },
    },
    recoveryCodes: parsed.recoveryCodes,
  };
};

/**
 * Sustituye los códigos de recuperación (exige un TOTP vigente). La clave de idempotencia la fija quien llama: una por
 * intento; repetirla responde 409 `recovery_codes_already_issued` sin volver a mostrar los códigos.
 */
export const requestRecoveryCodesRegenerate = async (code: string, idempotencyKey: string): Promise<string[]> => {
  const { data } = await cpClient.POST('/cp/auth/recovery-codes', {
    params: { header: { ...CLIENT_HEADERS, 'Idempotency-Key': idempotencyKey } },
    body: { code },
  });
  return cpRecoveryCodesSchema.parse(data).recoveryCodes;
};

/** Revoca el refresh en el servidor. */
export const requestLogout = async (): Promise<void> => {
  await cpClient.POST('/cp/auth/logout', { params: { header: CLIENT_HEADERS } });
};
