import { http, HttpResponse } from 'msw';

/** Código válido de los mocks. */
export const MOCK_SIGNUP_CODE = '123456';

/**
 * Marcador en memoria que simula la cookie HttpOnly de registro (`__Host-signup_session`).
 * El mock nunca guarda tokens reales ni escribe en el almacenamiento del navegador.
 */
let signupSessionEmail: string | null = null;

export const resetSignupMock = (): void => {
  signupSessionEmail = null;
};

/** Lee el cuerpo JSON como registro genérico; los campos se validan con typeof antes de usarse. */
const readBody = async (request: Request): Promise<Record<string, unknown>> => {
  const parsed: unknown = await request.json().catch(() => null);
  return typeof parsed === 'object' && parsed !== null ? Object.fromEntries(Object.entries(parsed)) : {};
};

const authError = (code: string, message: string, status: number, headers?: Record<string, string>) =>
  HttpResponse.json({ code, message, requestId: `req_${code.toLowerCase()}` }, { status, ...(headers ? { headers } : {}) });

/** Token de enlace que los mocks tratan como válido. */
export const MOCK_RESET_TOKEN = 'rtok_valido';

export const authHandlers = [
  // POST /auth/forgot-password: respuesta neutra, exista o no la cuenta.
  http.post('/api/v1/auth/forgot-password', () =>
    HttpResponse.json({ message: 'Si el correo puede recibir instrucciones, las enviaremos.' }, { status: 202 }),
  ),

  // POST /auth/reset-password: enlace (token) o correo + código. No inicia sesión.
  http.post('/api/v1/auth/reset-password', async ({ request }) => {
    const body = await readBody(request);
    if (typeof body.newPassword !== 'string') {
      return authError('validation_failed', 'Datos inválidos.', 422);
    }
    const byLink = typeof body.token === 'string' && body.token === MOCK_RESET_TOKEN;
    const byCode = typeof body.email === 'string' && body.code === MOCK_SIGNUP_CODE;
    if (!byLink && !byCode) {
      return authError('AUTH_CODE_INVALID', 'Código incorrecto o vencido.', 400);
    }
    return HttpResponse.json({ message: 'Contraseña actualizada correctamente.' });
  }),

  // POST /auth/otp/request: respuesta neutra, exista o no la cuenta.
  http.post('/api/v1/auth/otp/request', () =>
    HttpResponse.json({ message: 'Si el correo puede recibir un código, lo enviaremos.' }, { status: 202 }),
  ),

  // POST /auth/otp/verify: inicia sesión con el código de los mocks.
  http.post('/api/v1/auth/otp/verify', async ({ request }) => {
    const body = await readBody(request);
    if (body.code !== MOCK_SIGNUP_CODE || typeof body.email !== 'string') {
      return authError('AUTH_CODE_INVALID', 'Código incorrecto o vencido.', 400);
    }
    return HttpResponse.json({
      accessToken: 'mock_jwt_token_otp',
      user: { id: 'usr_12345', email: body.email, fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín' },
    });
  }),

  // POST /auth/signup: respuesta neutra, exista o no la cuenta.
  http.post('/api/v1/auth/signup', () =>
    HttpResponse.json({ message: 'Si el correo puede recibir un código, lo enviaremos.' }, { status: 202 }),
  ),

  // POST /auth/signup/verify
  http.post('/api/v1/auth/signup/verify', async ({ request }) => {
    const body = await readBody(request);
    if (body.code !== MOCK_SIGNUP_CODE || typeof body.email !== 'string') {
      return authError('AUTH_CODE_INVALID', 'Código incorrecto o vencido.', 400);
    }
    signupSessionEmail = body.email;
    return new HttpResponse(null, { status: 204 });
  }),

  // POST /auth/signup/complete: exige la sesión de registro y la consume.
  http.post('/api/v1/auth/signup/complete', async ({ request }) => {
    if (!signupSessionEmail) {
      return authError('AUTH_SIGNUP_SESSION_EXPIRED', 'La sesión de registro venció.', 401);
    }
    const body = await readBody(request);
    if (typeof body.fullName !== 'string' || typeof body.businessName !== 'string' || body.acceptTerms !== true) {
      return authError('validation_failed', 'Datos inválidos.', 422);
    }
    const email = signupSessionEmail;
    signupSessionEmail = null;
    return HttpResponse.json(
      {
        accessToken: 'mock_jwt_token_signup',
        user: {
          id: 'usr_signup_1',
          email,
          fullName: body.fullName,
          role: 'owner',
          tenantId: 'tenant_signup_1',
          companyName: body.businessName,
        },
      },
      { status: 201 },
    );
  }),
];
