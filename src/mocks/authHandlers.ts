import { http, HttpResponse } from 'msw';

/** Código válido de los mocks. */
export const MOCK_SIGNUP_CODE = '123456';

export interface MockAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: 'owner';
  tenantId: string;
  companyName: string;
}

let activeMockUser: MockAuthUser | null = null;

export const getMockAuthUser = (): MockAuthUser | null => activeMockUser;

export const setMockAuthUser = (user: MockAuthUser | null): void => {
  activeMockUser = user;
};

/**
 * Marcador en memoria que simula la cookie HttpOnly de registro (`__Host-signup_session`).
 * El mock nunca guarda tokens reales ni escribe en el almacenamiento del navegador.
 */
let signupSessionEmail: string | null = null;

export const resetAuthMock = (): void => {
  activeMockUser = null;
  signupSessionEmail = null;
};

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

/** Negocios de la persona de prueba (contrato 0.2: memberships + activeTenantId). */
export const MOCK_MEMBERSHIPS = [
  { tenantId: 'tenant_1', name: 'Modas Medellín', role: 'owner' },
  { tenantId: 'tenant_2', name: 'Calzado Bogotá', role: 'admin' },
] as const;

const DEFAULT_TENANT_ID = 'tenant_1';
let activeTenantId: string = DEFAULT_TENANT_ID;

export const resetTenantMock = (): void => {
  activeTenantId = DEFAULT_TENANT_ID;
};

/** Token de enlace que los mocks tratan como válido. */
export const MOCK_RESET_TOKEN = 'rtok_valido';

export const authHandlers = [
  // GET /auth/me: perfil con negocios, métodos de acceso y estado de onboarding.
  http.get('/api/v1/auth/me', () => {
    const user = getMockAuthUser();
    if (!user) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const active = MOCK_MEMBERSHIPS.find((membership) => membership.tenantId === activeTenantId) ?? MOCK_MEMBERSHIPS[0];
    return HttpResponse.json({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: active.role,
      tenantId: active.tenantId,
      companyName: active.name,
      memberships: MOCK_MEMBERSHIPS,
      activeTenantId: active.tenantId,
      methods: { password: true, google: false, identities: [] },
      onboarding: { status: 'completed' },
    });
  }),

  // POST /auth/switch-tenant: exige membresía; si no, 403.
  http.post('/api/v1/auth/switch-tenant', async ({ request }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const body = await readBody(request);
    const target = MOCK_MEMBERSHIPS.find((membership) => membership.tenantId === body.tenantId);
    if (!target) {
      return authError('forbidden', 'No perteneces a ese negocio.', 403);
    }
    activeTenantId = target.tenantId;
    return HttpResponse.json({ accessToken: `mock_jwt_token_${target.tenantId}`, expiresIn: 900, activeTenantId: target.tenantId });
  }),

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
    const user: MockAuthUser = {
      id: 'usr_12345',
      email: body.email,
      fullName: 'Carlos Mendoza',
      role: 'owner',
      tenantId: 'tenant_1',
      companyName: 'Modas Medellín',
    };
    activeMockUser = user;
    return HttpResponse.json({
      accessToken: 'mock_jwt_token_otp',
      user,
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
    const user: MockAuthUser = {
      id: 'usr_signup_1',
      email,
      fullName: body.fullName,
      role: 'owner',
      tenantId: 'tenant_signup_1',
      companyName: body.businessName,
    };
    activeMockUser = user;
    return HttpResponse.json(
      {
        accessToken: 'mock_jwt_token_signup',
        user,
      },
      { status: 201 },
    );
  }),
];
