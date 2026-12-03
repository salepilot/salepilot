import { http, HttpResponse } from 'msw';
import { SECTOR_IDS } from '@/shared/sectors';
import { getDevState, type MockRole } from './devState';
import { createMockMfa, MOCK_RECOVERY_CODES, MOCK_TOTP_CODE } from './mfaState';
import { MOCK_TENANT_ID, MOCK_TENANT_NAME } from './fixtures/jugueteria/constants';

/** Código válido de los mocks. */
export const MOCK_SIGNUP_CODE = '123456';

export interface MockAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: MockRole;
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

/** Métodos de acceso de la persona de prueba: contraseña propia y Google sin vincular. */
const MOCK_PASSWORD = 'ClaveActual123';
/** Token de reautenticación de los mocks: solo sirve en el navegador de desarrollo y pruebas. */
export const MOCK_REAUTH_TOKEN = 'rau_mock_reauth';
export const MOCK_GOOGLE_IDENTITY_ID = 'idn_1001';
let hasPassword = true;
let googleLinked = false;

/** Passkey simulada; `credentialId` es interno y no se expone en la API. */
interface MockPasskey {
  id: string;
  name: string;
  authenticatorAttachment: 'platform' | 'cross-platform' | null;
  createdAt: string;
  lastUsedAt: string | null;
  credentialId: string;
}

const createSeedPasskeys = (): MockPasskey[] => [
  {
    id: 'pky_mock_1',
    name: 'Este dispositivo',
    authenticatorAttachment: 'platform',
    createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
    lastUsedAt: null,
    credentialId: 'bW9jay1wYXNza2V5LWNyZWRlbnRpYWw',
  },
];

let mockPasskeys: MockPasskey[] = createSeedPasskeys();
let passkeySequence = 1;

/** Desafíos WebAuthn simulados: se emiten una vez y se invalidan al usarse, como el servidor real. */
let passkeyLoginChallengeId: string | null = null;
let passkeyRegistrationChallengeId: string | null = null;
let passkeyChallengeSequence = 0;
/** Lo respondido en el onboarding (PUT/GET /onboarding/profile); empieza vacío. */
const mockOnboardingProfile: Record<string, unknown> = {};

const toPasskeyDto = (passkey: MockPasskey) => ({
  id: passkey.id,
  name: passkey.name,
  authenticatorAttachment: passkey.authenticatorAttachment,
  createdAt: passkey.createdAt,
  lastUsedAt: passkey.lastUsedAt,
});

/** Lee el cuerpo JSON como registro genérico; los campos se validan con typeof antes de usarse. */
const readBody = async (request: Request): Promise<Record<string, unknown>> => {
  const parsed: unknown = await request.json().catch(() => null);
  return typeof parsed === 'object' && parsed !== null ? Object.fromEntries(Object.entries(parsed)) : {};
};

const authError = (code: string, message: string, status: number, headers?: Record<string, string>) =>
  HttpResponse.json({ code, message, requestId: `req_${code.toLowerCase()}` }, { status, ...(headers ? { headers } : {}) });

let mfa = createMockMfa<MockAuthUser>();

const MFA_CHALLENGE_SECONDS = 300;
const MFA_MAX_ATTEMPTS = 5;
/** QR de relleno: los mocks no generan un código real. */
const MOCK_QR = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><path d="M0 0h1v1H0zM2 0h1v1H2zM1 1h1v1H1zM3 1h1v1H3zM0 2h1v1H0zM2 2h2v2H2z"/></svg>')}`;

/** Cierra un primer factor correcto: con la verificación activada responde 202 sin sesión. */
export const completeMockAccess = <Body extends Record<string, unknown>>(user: MockAuthUser, session: Body) => {
  if (mfa.enabledAt) {
    mfa.challengeUser = user;
    mfa.attempts = 0;
    return HttpResponse.json({ mfaRequired: true, expiresIn: MFA_CHALLENGE_SECONDS }, { status: 202 });
  }
  setMockAuthUser(user);
  return HttpResponse.json(session);
};

/** Activa o apaga la verificación en dos pasos simulada (pruebas). */
export const setMockMfaEnabled = (enabled: boolean): void => {
  mfa = createMockMfa<MockAuthUser>();
  if (enabled) {
    mfa.enabledAt = new Date().toISOString();
    mfa.recoveryCodes = [...MOCK_RECOVERY_CODES];
  }
};

/** Gasta el código de la app o uno de recuperación; `false` si no sirve. */
const spendMockFactor = (body: Record<string, unknown>): boolean => {
  if (body.code === MOCK_TOTP_CODE) return true;
  const index = typeof body.recoveryCode === 'string' ? mfa.recoveryCodes.indexOf(body.recoveryCode.trim().toUpperCase()) : -1;
  if (index < 0) return false;
  mfa.recoveryCodes.splice(index, 1);
  return true;
};

const invalidCode = () => authError('AUTH_CODE_INVALID', 'Código incorrecto o vencido.', 400);

/** Comprueba sesión, reautenticación y segundo factor de las acciones sobre una verificación ya activada. */
const rejectMockMfaAction = (body: Record<string, unknown>) => {
  if (!getMockAuthUser()) return authError('unauthenticated', 'No hay una sesión activa.', 401);
  if (body.reauthToken !== MOCK_REAUTH_TOKEN) return authError('reauth_required', 'Confirma tu identidad para continuar.', 403);
  if (!mfa.enabledAt) return authError('mfa_not_enabled', 'La verificación en dos pasos no está activada.', 409);
  return spendMockFactor(body) ? null : invalidCode();
};

const mfaHandlers = [
  http.get('/api/v1/auth/mfa', () => {
    if (!getMockAuthUser()) return authError('unauthenticated', 'No hay una sesión activa.', 401);
    return HttpResponse.json({ available: true, enabled: mfa.enabledAt !== null, enabledAt: mfa.enabledAt, recoveryCodesRemaining: mfa.recoveryCodes.length });
  }),

  http.post('/api/v1/auth/mfa/verify', async ({ request }) => {
    const body = await readBody(request);
    const user = mfa.challengeUser;
    if (!user || mfa.attempts >= MFA_MAX_ATTEMPTS) return authError('AUTH_MFA_CHALLENGE_EXPIRED', 'La verificación venció.', 401);
    mfa.attempts += 1;
    if (!spendMockFactor(body)) return invalidCode();
    mfa.challengeUser = null;
    setMockAuthUser(user);
    return HttpResponse.json({ accessToken: 'mock_jwt_token_mfa', expiresIn: 900, user });
  }),

  http.post('/api/v1/auth/mfa/totp/setup', async ({ request }) => {
    const body = await readBody(request);
    if (!getMockAuthUser()) return authError('unauthenticated', 'No hay una sesión activa.', 401);
    if (body.reauthToken !== MOCK_REAUTH_TOKEN) return authError('reauth_required', 'Confirma tu identidad para continuar.', 403);
    if (mfa.enabledAt) return authError('mfa_already_enabled', 'La verificación en dos pasos ya está activada.', 409);
    mfa.hasPendingSetup = true;
    return HttpResponse.json({ secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/SalePilot:demo?secret=JBSWY3DPEHPK3PXP', qrDataUri: MOCK_QR, expiresIn: 600 });
  }),

  http.post('/api/v1/auth/mfa/totp/confirm', async ({ request }) => {
    const body = await readBody(request);
    if (!getMockAuthUser()) return authError('unauthenticated', 'No hay una sesión activa.', 401);
    if (!mfa.hasPendingSetup) return authError('mfa_setup_expired', 'La activación venció.', 409);
    if (body.code !== MOCK_TOTP_CODE) return invalidCode();
    setMockMfaEnabled(true);
    return HttpResponse.json({ recoveryCodes: mfa.recoveryCodes });
  }),

  http.post('/api/v1/auth/mfa/totp/disable', async ({ request }) => {
    const rejected = rejectMockMfaAction(await readBody(request));
    if (rejected) return rejected;
    setMockMfaEnabled(false);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('/api/v1/auth/mfa/recovery-codes', async ({ request }) => {
    const rejected = rejectMockMfaAction(await readBody(request));
    if (rejected) return rejected;
    mfa.recoveryCodes = MOCK_RECOVERY_CODES.map((code) => code.split('').reverse().join(''));
    return HttpResponse.json({ recoveryCodes: mfa.recoveryCodes });
  }),
];

export const resetAuthMock = (): void => {
  mfa = createMockMfa<MockAuthUser>();
  hasPassword = true;
  googleLinked = false;
  activeMockUser = null;
  signupSessionEmail = null;
  mockPasskeys = createSeedPasskeys();
  passkeySequence = 1;
  passkeyLoginChallengeId = null;
  passkeyRegistrationChallengeId = null;
  passkeyChallengeSequence = 0;
  invitationConsumed = false;
};

export const resetSignupMock = (): void => {
  signupSessionEmail = null;
};

/** Negocios de la persona de prueba (contrato 0.2: memberships + activeTenantId). */
const MOCK_MEMBERSHIPS = [
  { tenantId: MOCK_TENANT_ID, name: MOCK_TENANT_NAME, role: 'owner' },
  { tenantId: 'tenant_2', name: 'Calzado Bogotá', role: 'admin' },
] as const;

/** Rol que entrega el servidor simulado: el que se prueba desde el panel de desarrollo o el de la membresía. */
export const resolveMockRole = (membershipRole: MockRole): MockRole => getDevState().roleOverride ?? membershipRole;

/** Invitación del equipo que los mocks tratan como válida (la del ejemplo del contrato). Se usa una sola vez. */
export const MOCK_INVITATION_TOKEN = 'inv_token_abc123';
/** Invitación cuya persona ya es integrante: responde 409 `already_member`. */
export const MOCK_INVITATION_MEMBER_TOKEN = 'inv_token_member';
/** Negocio al que lleva la invitación válida: el segundo negocio de la persona de prueba. */
export const MOCK_INVITED_TENANT_ID = 'tenant_2';
const MOCK_INVITED_ROLE = 'agent';
let invitationConsumed = false;

/** Consume la invitación válida y devuelve a qué negocio y con qué rol entra la persona; `null` si ya se usó. */
export const consumeMockInvitation = (): { tenantId: string; role: typeof MOCK_INVITED_ROLE } | null => {
  if (invitationConsumed) return null;
  invitationConsumed = true;
  return { tenantId: MOCK_INVITED_TENANT_ID, role: MOCK_INVITED_ROLE };
};

/** Una sola tienda por defecto; con `multiBusiness` (panel o pruebas) o tras aceptar la invitación aparece el segundo negocio. */
const getMemberships = () => (getDevState().multiBusiness || invitationConsumed ? MOCK_MEMBERSHIPS : MOCK_MEMBERSHIPS.slice(0, 1));

/** Negocio que crea el registro de los mocks: la persona nueva solo pertenece a ese y su onboarding empieza en cero. */
export const MOCK_SIGNUP_TENANT_ID = 'tenant_signup_1';

const DEFAULT_TENANT_ID = MOCK_TENANT_ID;
let activeTenantId: string = DEFAULT_TENANT_ID;

export const resetTenantMock = (): void => {
  activeTenantId = DEFAULT_TENANT_ID;
};

/** Token de enlace que los mocks tratan como válido. */
export const MOCK_RESET_TOKEN = 'rtok_valido';

export const authHandlers = [
  ...mfaHandlers,

  // GET /auth/me: perfil con negocios, métodos de acceso y estado de onboarding.
  http.get('/api/v1/auth/me', () => {
    const user = getMockAuthUser();
    if (!user) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const isNewSignup = user.tenantId === MOCK_SIGNUP_TENANT_ID;
    const memberships = isNewSignup ? [{ tenantId: user.tenantId, name: user.companyName, role: user.role }] : getMemberships();
    const found = memberships.find((membership) => membership.tenantId === (isNewSignup ? user.tenantId : activeTenantId)) ?? memberships[0];
    if (!found) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const active = { ...found, role: resolveMockRole(found.role) };
    return HttpResponse.json({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: active.role,
      tenantId: active.tenantId,
      companyName: active.name,
      memberships: memberships.map((membership) =>
        membership.tenantId === active.tenantId ? { ...membership, role: active.role } : membership,
      ),
      activeTenantId: active.tenantId,
      methods: {
        password: hasPassword,
        google: googleLinked,
        identities: googleLinked ? [{ id: MOCK_GOOGLE_IDENTITY_ID, provider: 'google' }] : [],
      },
      onboarding: { status: isNewSignup ? 'not_started' : 'completed' },
    });
  }),

  // POST /auth/passkey/options: desafío de la ceremonia WebAuthn (sin correo, credenciales detectables).
  http.post('/api/v1/auth/passkey/options', ({ request }) => {
    passkeyChallengeSequence += 1;
    passkeyLoginChallengeId = `pkc_mock_${passkeyChallengeSequence}`;
    return HttpResponse.json({
      challengeId: passkeyLoginChallengeId,
      publicKey: {
        challenge: 'bW9jay1jaGFsbGVuZ2U',
        rpId: new URL(request.url).hostname,
        timeout: 60000,
        userVerification: 'preferred',
      },
    });
  }),

  // POST /auth/passkey/verify: acepta la aserción simulada una sola vez y crea la sesión.
  http.post('/api/v1/auth/passkey/verify', async ({ request }) => {
    const body = await readBody(request);
    const credential =
      typeof body.credential === 'object' && body.credential !== null
        ? (body.credential as Record<string, unknown>)
        : null;
    const assertion =
      credential && typeof credential.response === 'object' && credential.response !== null
        ? (credential.response as Record<string, unknown>)
        : null;
    const isValid =
      passkeyLoginChallengeId !== null &&
      body.challengeId === passkeyLoginChallengeId &&
      credential !== null &&
      typeof credential.id === 'string' &&
      credential.type === 'public-key' &&
      assertion !== null &&
      typeof assertion.signature === 'string';

    if (!isValid) {
      return authError('AUTH_PASSKEY_INVALID', 'No pudimos verificar la passkey.', 401);
    }

    passkeyLoginChallengeId = null;
    const usedPasskey = mockPasskeys[0];
    if (usedPasskey) usedPasskey.lastUsedAt = new Date().toISOString();
    const user: MockAuthUser = {
      id: 'usr_12345',
      email: 'carlos.mendoza@ejemplo.co',
      fullName: 'Carlos Mendoza',
      role: resolveMockRole('owner'),
      tenantId: MOCK_TENANT_ID,
      companyName: MOCK_TENANT_NAME,
    };
    return completeMockAccess(user, { accessToken: 'mock_jwt_token_passkey', expiresIn: 900, user });
  }),

  // GET /auth/passkeys: lista de passkeys de la cuenta.
  http.get('/api/v1/auth/passkeys', () => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    return HttpResponse.json({ items: mockPasskeys.map(toPasskeyDto) });
  }),

  // POST /auth/reauth: confirma la identidad (contraseña, o código si la cuenta no tiene contraseña) y entrega el token de 5 minutos.
  http.post('/api/v1/auth/reauth', async ({ request }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const body = await readBody(request);
    if (typeof body.currentPassword === 'string') {
      if (!hasPassword || body.currentPassword !== MOCK_PASSWORD) {
        return authError('unauthenticated', 'La contraseña actual no es correcta.', 401);
      }
    } else if (hasPassword || body.reauthCode !== MOCK_SIGNUP_CODE) {
      return authError('AUTH_CODE_INVALID', 'Código incorrecto o vencido.', 400);
    }
    return HttpResponse.json({ reauthToken: MOCK_REAUTH_TOKEN, expiresIn: 300 });
  }),

  // POST /auth/passkeys/options: desafío de registro con credenciales detectables.
  http.post('/api/v1/auth/passkeys/options', async ({ request }) => {
    const current = getMockAuthUser();
    if (!current) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    if ((await readBody(request)).reauthToken !== MOCK_REAUTH_TOKEN) {
      return authError('reauth_required', 'Confirma tu identidad para continuar.', 403);
    }
    passkeyChallengeSequence += 1;
    passkeyRegistrationChallengeId = `pkr_mock_${passkeyChallengeSequence}`;
    return HttpResponse.json({
      challengeId: passkeyRegistrationChallengeId,
      publicKey: {
        challenge: 'bW9jay1jaGFsbGVuZ2U',
        rp: { id: new URL(request.url).hostname, name: 'SalePilot' },
        user: { id: btoa('usr_12345'), name: current.email, displayName: current.fullName },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        timeout: 60000,
        attestation: 'none',
        authenticatorSelection: {
          residentKey: 'required',
          userVerification: 'preferred',
          authenticatorAttachment: 'platform',
        },
        excludeCredentials: mockPasskeys.map((passkey) => ({ type: 'public-key', id: passkey.credentialId })),
      },
    });
  }),

  // POST /auth/passkeys: registra la credencial simulada y la agrega a la lista.
  http.post('/api/v1/auth/passkeys', async ({ request }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const body = await readBody(request);
    const credential =
      typeof body.credential === 'object' && body.credential !== null
        ? (body.credential as Record<string, unknown>)
        : null;
    const attestation =
      credential && typeof credential.response === 'object' && credential.response !== null
        ? (credential.response as Record<string, unknown>)
        : null;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const credentialId = credential && typeof credential.id === 'string' ? credential.id : null;
    const isValid =
      passkeyRegistrationChallengeId !== null &&
      body.challengeId === passkeyRegistrationChallengeId &&
      credential !== null &&
      credentialId !== null &&
      credential.type === 'public-key' &&
      attestation !== null &&
      typeof attestation.attestationObject === 'string' &&
      name.length > 0 &&
      name.length <= 60;

    if (!isValid) {
      return authError('AUTH_PASSKEY_INVALID', 'No pudimos registrar la passkey.', 400);
    }

    passkeyRegistrationChallengeId = null;
    passkeySequence += 1;
    const passkey: MockPasskey = {
      id: `pky_mock_${passkeySequence}`,
      name,
      authenticatorAttachment: credential.authenticatorAttachment === 'cross-platform' ? 'cross-platform' : 'platform',
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      credentialId: credentialId ?? '',
    };
    mockPasskeys = [passkey, ...mockPasskeys];
    return HttpResponse.json(toPasskeyDto(passkey), { status: 201 });
  }),

  // PATCH /auth/passkeys/{id}: solo cambia el nombre visible.
  http.patch('/api/v1/auth/passkeys/:id', async ({ request, params }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const passkey = mockPasskeys.find((item) => item.id === params.id);
    if (!passkey) {
      return authError('not_found', 'No existe esa passkey.', 404);
    }
    const body = await readBody(request);
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length === 0 || name.length > 60) {
      return authError('validation_failed', 'Datos inválidos.', 422);
    }
    passkey.name = name;
    return HttpResponse.json(toPasskeyDto(passkey));
  }),

  // DELETE /auth/passkeys/{id}: no deja quitar el último método de acceso.
  http.delete('/api/v1/auth/passkeys/:id', ({ request, params }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    if (request.headers.get('x-reauth-token') !== MOCK_REAUTH_TOKEN) {
      return authError('reauth_required', 'Confirma tu identidad para continuar.', 403);
    }
    const index = mockPasskeys.findIndex((item) => item.id === params.id);
    if (index === -1) {
      return authError('not_found', 'No existe esa passkey.', 404);
    }
    if (mockPasskeys.length === 1 && !hasPassword && !googleLinked) {
      return authError('AUTH_LAST_METHOD', 'Es tu único método de acceso.', 409);
    }
    mockPasskeys.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  // PUT /auth/password: cambia con la contraseña actual, o pone una con el código de reautenticación.
  http.put('/api/v1/auth/password', async ({ request }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const body = await readBody(request);
    if (typeof body.newPassword !== 'string') {
      return authError('validation_failed', 'Datos inválidos.', 422);
    }
    if (typeof body.currentPassword === 'string') {
      if (body.currentPassword !== MOCK_PASSWORD) {
        return authError('unauthenticated', 'La contraseña actual no es correcta.', 401);
      }
    } else if (body.reauthCode !== MOCK_SIGNUP_CODE) {
      return authError('AUTH_CODE_INVALID', 'Código incorrecto o vencido.', 400);
    }
    hasPassword = true;
    return new HttpResponse(null, { status: 204 });
  }),

  // GET /auth/google/start: en producción es una redirección; el front de mocks la pide con fetch y vuelve a /acceso/retorno.
  http.get('/api/v1/auth/google/start', ({ request }) => {
    const intent = new URL(request.url).searchParams.get('intent');
    if (intent === 'signup') {
      return HttpResponse.json({ returnUrl: '/acceso/retorno?status=new&reason=google_signup_required' });
    }
    setMockAuthUser({ id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: resolveMockRole('owner'), tenantId: MOCK_TENANT_ID, companyName: MOCK_TENANT_NAME });
    return HttpResponse.json({ returnUrl: '/acceso/retorno?status=ok&reason=login' });
  }),

  // POST /auth/google/link: el "proveedor" de los mocks vive en esta misma app y vuelve ya vinculado.
  http.post('/api/v1/auth/google/link', async ({ request }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    if ((await readBody(request)).reauthToken !== MOCK_REAUTH_TOKEN) {
      return authError('reauth_required', 'Confirma tu identidad para continuar.', 403);
    }
    googleLinked = true;
    return HttpResponse.json({ authorizationUrl: `${new URL(request.url).origin}/acceso/retorno?status=ok&reason=identity_linked` });
  }),

  // DELETE /auth/identities/{id}: no deja quitar el último método de acceso.
  http.delete('/api/v1/auth/identities/:id', ({ request, params }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    if (request.headers.get('x-reauth-token') !== MOCK_REAUTH_TOKEN) {
      return authError('reauth_required', 'Confirma tu identidad para continuar.', 403);
    }
    if (params.id !== MOCK_GOOGLE_IDENTITY_ID || !googleLinked) {
      return authError('not_found', 'No existe ese método de acceso.', 404);
    }
    if (!hasPassword) {
      return authError('AUTH_LAST_METHOD', 'Es tu único método de acceso.', 409);
    }
    googleLinked = false;
    return new HttpResponse(null, { status: 204 });
  }),

  // PUT /onboarding/profile: al menos un campo; país y moneda solo CO/COP en v1.
  http.put('/api/v1/onboarding/profile', async ({ request }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const body = await readBody(request);
    const known = ['sells', 'alreadySelling', 'sector', 'country', 'currency'];
    const keys = Object.keys(body);
    const valid =
      keys.length > 0 &&
      keys.every((key) => known.includes(key)) &&
      (body.sells === undefined || (typeof body.sells === 'string' && body.sells.length <= 120)) &&
      (body.alreadySelling === undefined || typeof body.alreadySelling === 'boolean') &&
      (body.sector === undefined || (typeof body.sector === 'string' && SECTOR_IDS.some((id) => id === body.sector))) &&
      (body.country === undefined || body.country === 'CO') &&
      (body.currency === undefined || body.currency === 'COP');
    if (!valid) {
      return authError('validation_failed', 'Datos inválidos.', 422);
    }
    for (const key of ['sells', 'alreadySelling', 'sector']) {
      if (body[key] !== undefined) mockOnboardingProfile[key] = body[key];
    }
    return new HttpResponse(null, { status: 204 });
  }),

  // GET /onboarding/profile: devuelve lo respondido en el onboarding (los campos sin responder no vienen).
  http.get('/api/v1/onboarding/profile', () => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    // Con el escenario del panel, el negocio responde un sector aunque no lo haya guardado.
    const sector = mockOnboardingProfile.sector ?? (getDevState().sectorChosen ? 'apparel' : undefined);
    return HttpResponse.json(sector ? { ...mockOnboardingProfile, sector } : mockOnboardingProfile);
  }),

  // POST /auth/switch-tenant: exige membresía; si no, 403.
  http.post('/api/v1/auth/switch-tenant', async ({ request }) => {
    if (!getMockAuthUser()) {
      return authError('unauthenticated', 'No hay una sesión activa.', 401);
    }
    const body = await readBody(request);
    const target = getMemberships().find((membership) => membership.tenantId === body.tenantId);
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
      role: resolveMockRole('owner'),
      tenantId: MOCK_TENANT_ID,
      companyName: MOCK_TENANT_NAME,
    };
    return completeMockAccess(user, { accessToken: 'mock_jwt_token_otp', user });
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
    const joining = body.invitationToken !== undefined;
    // Con invitación no se crea negocio. Una invitación que no sirve es un 422 sobre ese campo, como en el servidor.
    if (joining && body.invitationToken !== MOCK_INVITATION_TOKEN) {
      return HttpResponse.json(
        {
          code: 'validation_failed',
          message: 'Verifica los campos ingresados en el formulario.',
          requestId: 'req_validation_failed',
          details: { field: 'invitationToken', error: 'La invitación no es válida o venció.' },
        },
        { status: 422 },
      );
    }
    if (typeof body.fullName !== 'string' || (!joining && typeof body.businessName !== 'string') || body.acceptTerms !== true) {
      return authError('validation_failed', 'Datos inválidos.', 422);
    }
    const email = signupSessionEmail;
    signupSessionEmail = null;
    const invited = joining ? consumeMockInvitation() : null;
    const user: MockAuthUser = {
      id: 'usr_signup_1',
      email,
      fullName: body.fullName,
      role: invited ? invited.role : 'owner',
      tenantId: invited ? invited.tenantId : MOCK_SIGNUP_TENANT_ID,
      companyName: invited ? MOCK_TENANT_NAME : String(body.businessName),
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

/** Estado del mock para pruebas: contraseña propia y Google vinculado o no. */
export const setMockAccessMethods = (methods: { password: boolean; google: boolean }): void => {
  hasPassword = methods.password;
  googleLinked = methods.google;
};
