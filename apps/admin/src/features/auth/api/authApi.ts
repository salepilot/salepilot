import { CLIENT_HEADERS, cpClient, cpLoginResponseSchema, cpSessionSchema, setAccessToken, type CpLoginResponse, type CpSession } from '@/shared/api';

/** Paso 1: correo y contraseña. El servidor siempre exige segundo factor y no revela si el correo existe. */
export const requestLogin = async (input: { email: string; password: string }): Promise<CpLoginResponse> => {
  const { data } = await cpClient.POST('/cp/auth/login', { params: { header: CLIENT_HEADERS }, body: input });
  return cpLoginResponseSchema.parse(data);
};

/** Paso 2: código TOTP. El refresh llega en una cookie HttpOnly; el access token queda solo en memoria. */
export const requestMfaVerify = async (input: { mfaToken: string; code: string }): Promise<CpSession> => {
  const { data } = await cpClient.POST('/cp/auth/mfa/verify', { params: { header: CLIENT_HEADERS }, body: input });
  const session = cpSessionSchema.parse(data);
  setAccessToken(session.accessToken);
  return session;
};

/** Revoca el refresh en el servidor. */
export const requestLogout = async (): Promise<void> => {
  await cpClient.POST('/cp/auth/logout', { params: { header: CLIENT_HEADERS } });
};
