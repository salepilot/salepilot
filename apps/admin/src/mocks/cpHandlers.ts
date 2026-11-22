import { delay, http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { findMockAccountByEmail, findMockAccountById, MOCK_ACCOUNTS, MOCK_PASSWORD, MOCK_TOTP_CODE } from './accounts';
import { hasScenario } from './scenarios';

type CpSession = components['schemas']['CpSession'];

/** Vigencia de los retos y tokens simulados (espejo del servidor: reto 300 s, access 600 s). */
const MFA_TTL_MS = 300_000;
const ACCESS_TTL_SECONDS = 600;
const SHORT_ACCESS_TTL_SECONDS = 75;
const MFA_MAX_ATTEMPTS = 5;
const RETRY_AFTER_SECONDS = '30';
const REFRESH_COOKIE = 'cp_refresh_mock';
const ACCESS_PREFIX = 'mock.';

/** Secreto TOTP del alta simulada (no es real: los mocks aceptan siempre `MOCK_TOTP_CODE`). */
const MOCK_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
/** Códigos de recuperación de prueba (formato `XXXXX-XXXXX`, Crockford base32). Un solo uso por sesión del worker. */
const MOCK_RECOVERY_CODES: readonly string[] = [
  '7K3QD-M9X2P', '0B4ZR-T8WQ1', 'H2N6V-KX9C3', 'M5P0S-ZJ4D8', 'Q8R1T-B6YW2',
  'V3W7X-C0N5K', 'Z9A2B-D4E6F', '1G3H5-J7K9M', '4N6P8-Q0R2S', '8T1V3-W5X7Y',
];
const LOW_RECOVERY_CODES = 2;
const SLOW_MS = 2_500;
const usedRecoveryCodes = new Set<string>();

type MfaPurpose = 'verify' | 'enroll';

interface Challenge {
  accountId: string;
  purpose: MfaPurpose;
  expiresAt: number;
  attempts: number;
}
const challenges = new Map<string, Challenge>();
let rotation = 0;

const requestId = (): string => `req_mock_${Math.random().toString(36).slice(2, 9)}`;

const fail = (status: number, code: string, message: string, headers?: Record<string, string>) =>
  HttpResponse.json({ code, message, requestId: requestId() }, { status, ...(headers ? { headers } : {}) });

const invalidCode = () => fail(401, 'unauthenticated', 'Verificación inválida.');

const stringField = (body: unknown, key: string): string => {
  if (!body || typeof body !== 'object' || !(key in body)) return '';
  const value: unknown = Reflect.get(body, key);
  return typeof value === 'string' ? value : '';
};

/** Cuenta un intento sobre el reto (vigente, del propósito pedido y bajo el tope); `null` si no sirve. */
const takeChallenge = (token: string, purpose: MfaPurpose): Challenge | null => {
  const challenge = challenges.get(token);
  if (!challenge || challenge.expiresAt < Date.now() || challenge.purpose !== purpose) return null;
  challenge.attempts += 1;
  if (challenge.attempts > MFA_MAX_ATTEMPTS) {
    challenges.delete(token);
    return null;
  }
  return challenge;
};

const bearerAccount = (request: Request) => {
  const header = request.headers.get('authorization') ?? '';
  const accountId = header.startsWith(`Bearer ${ACCESS_PREFIX}`) ? header.slice(`Bearer ${ACCESS_PREFIX}`.length).split('.')[0] : undefined;
  return accountId ? findMockAccountById(accountId) : undefined;
};

/** Escenarios que afectan a cualquier petición. */
const globalScenario = () => {
  if (hasScenario('offline')) return HttpResponse.error();
  if (hasScenario('server-error')) return fail(500, 'internal_error', 'Error simulado.');
  return null;
};

/**
 * El refresh real vive en una cookie HttpOnly. Un mock en el navegador no puede crearla así: usa una cookie
 * LEGIBLE solo en desarrollo para que recargar restaure la sesión. Nunca existe en staging ni en producción.
 */
const readRefreshCookie = (): string | null => {
  const match = document.cookie.split('; ').find((entry) => entry.startsWith(`${REFRESH_COOKIE}=`));
  return match ? decodeURIComponent(match.slice(REFRESH_COOKIE.length + 1)) : null;
};
const writeRefreshCookie = (accountId: string | null): void => {
  document.cookie =
    accountId === null
      ? `${REFRESH_COOKIE}=; path=/; max-age=0; SameSite=Strict`
      : `${REFRESH_COOKIE}=${encodeURIComponent(`${accountId}:${++rotation}`)}; path=/; max-age=28800; SameSite=Strict`;
};

const sessionFor = (accountId: string): CpSession | null => {
  const account = findMockAccountById(accountId);
  if (!account) return null;
  return {
    accessToken: `${ACCESS_PREFIX}${accountId}.${Date.now().toString(36)}`,
    expiresIn: hasScenario('short-token') ? SHORT_ACCESS_TTL_SECONDS : ACCESS_TTL_SECONDS,
    account,
  };
};

const credentialsBody = async (request: Request): Promise<{ email: string; password: string } | null> => {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return null;
  const email: unknown = 'email' in body ? body.email : undefined;
  const password: unknown = 'password' in body ? body.password : undefined;
  return typeof email === 'string' && typeof password === 'string' ? { email, password } : null;
};

export const cpHandlers = [
  http.post('*/api/v1/cp/auth/login', async ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    if (hasScenario('rate-limit')) return fail(429, 'rate_limited', 'Demasiados intentos.', { 'Retry-After': RETRY_AFTER_SECONDS });
    const body = await credentialsBody(request);
    if (!body) return fail(422, 'validation_error', 'Datos inválidos.');
    const account = findMockAccountByEmail(body.email);
    // Mismo error para correo inexistente y contraseña incorrecta: no se revela si la cuenta existe.
    if (!account || body.password !== MOCK_PASSWORD || hasScenario('unauthorized')) {
      return fail(401, 'unauthenticated', 'Credenciales inválidas.');
    }
    const mfaToken = `mfa_${crypto.randomUUID()}`;
    const purpose: MfaPurpose = hasScenario('mfa-enroll') ? 'enroll' : 'verify';
    challenges.set(mfaToken, { accountId: account.id, purpose, expiresAt: Date.now() + MFA_TTL_MS, attempts: 0 });
    return HttpResponse.json({ mfaToken, expiresIn: MFA_TTL_MS / 1000, mfaStatus: purpose });
  }),

  http.post('*/api/v1/cp/auth/mfa/verify', async ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    if (hasScenario('rate-limit')) return fail(429, 'rate_limited', 'Demasiados intentos.', { 'Retry-After': RETRY_AFTER_SECONDS });
    const body: unknown = await request.json().catch(() => null);
    const token = stringField(body, 'mfaToken');
    const code = stringField(body, 'code');
    const taken = takeChallenge(token, 'verify');
    if (!taken) return invalidCode();
    // TOTP simulado o uno de los códigos de recuperación de prueba (un solo uso, como en el servidor).
    const recovery = code.toUpperCase();
    const isRecovery = MOCK_RECOVERY_CODES.includes(recovery) && !usedRecoveryCodes.has(recovery);
    if ((code !== MOCK_TOTP_CODE && !isRecovery) || hasScenario('mfa-wrong')) return invalidCode();
    if (isRecovery) usedRecoveryCodes.add(recovery);
    challenges.delete(token);
    const session = sessionFor(taken.accountId);
    if (!session) return invalidCode();
    writeRefreshCookie(taken.accountId);
    const remaining = hasScenario('recovery-low') ? LOW_RECOVERY_CODES : MOCK_RECOVERY_CODES.length - usedRecoveryCodes.size;
    return HttpResponse.json({ ...session, recoveryCodesRemaining: remaining });
  }),

  http.post('*/api/v1/cp/auth/mfa/enroll/start', async ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    if (hasScenario('rate-limit')) return fail(429, 'rate_limited', 'Demasiados intentos.', { 'Retry-After': RETRY_AFTER_SECONDS });
    const body: unknown = await request.json().catch(() => null);
    const taken = takeChallenge(stringField(body, 'mfaToken'), 'enroll');
    const account = taken ? findMockAccountById(taken.accountId) : undefined;
    if (!taken || !account) return invalidCode();
    return HttpResponse.json({
      secret: MOCK_TOTP_SECRET,
      otpauthUri: `otpauth://totp/SalePilot%20Control:${encodeURIComponent(account.email)}?secret=${MOCK_TOTP_SECRET}&issuer=SalePilot%20Control&digits=6&period=30`,
      expiresIn: Math.max(0, Math.floor((taken.expiresAt - Date.now()) / 1000)),
    });
  }),

  http.post('*/api/v1/cp/auth/mfa/enroll/confirm', async ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    if (hasScenario('rate-limit')) return fail(429, 'rate_limited', 'Demasiados intentos.', { 'Retry-After': RETRY_AFTER_SECONDS });
    const body: unknown = await request.json().catch(() => null);
    const token = stringField(body, 'mfaToken');
    const taken = takeChallenge(token, 'enroll');
    if (!taken || stringField(body, 'code') !== MOCK_TOTP_CODE || hasScenario('mfa-wrong')) return invalidCode();
    challenges.delete(token);
    const session = sessionFor(taken.accountId);
    if (!session) return invalidCode();
    usedRecoveryCodes.clear();
    writeRefreshCookie(taken.accountId);
    return HttpResponse.json({ ...session, recoveryCodes: [...MOCK_RECOVERY_CODES] });
  }),

  http.post('*/api/v1/cp/auth/recovery-codes', async ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    if (!bearerAccount(request)) return fail(401, 'unauthenticated', 'Sesión inválida.');
    if (!request.headers.get('idempotency-key')) return fail(422, 'validation_failed', 'Falta la clave de idempotencia.');
    const body: unknown = await request.json().catch(() => null);
    if (stringField(body, 'code') !== MOCK_TOTP_CODE) {
      return HttpResponse.json(
        { code: 'validation_failed', message: 'Revisa los datos.', details: { field: 'code', error: 'El código del segundo factor no es válido o ya se usó.' }, requestId: requestId() },
        { status: 422 },
      );
    }
    usedRecoveryCodes.clear();
    return HttpResponse.json({ recoveryCodes: [...MOCK_RECOVERY_CODES] });
  }),

  http.get('*/api/v1/cp/accounts', async ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    const actor = bearerAccount(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sesión inválida.');
    if (hasScenario('slow')) await delay(SLOW_MS);
    if (hasScenario('forbidden') || !actor.permissions.includes('cprole:manage')) return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
    // `recovery-low`: una cuenta con pocos códigos; con `mfa-enroll`, otra con la ventana de alta abierta (tras un reset).
    const items = MOCK_ACCOUNTS.map((account) => {
      if (account.role === 'OPS_ADMIN' && hasScenario('recovery-low')) return { ...account, recoveryCodesRemaining: LOW_RECOVERY_CODES };
      if (account.role === 'SUPPORT_ADMIN' && hasScenario('mfa-enroll')) return { ...account, mfaEnabled: false, mfaEnrollmentOpen: true, recoveryCodesRemaining: 0 };
      return account;
    });
    return HttpResponse.json({ items });
  }),

  http.post('*/api/v1/cp/accounts/:accountId/mfa/reset', async ({ request, params }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    const actor = bearerAccount(request);
    if (!actor) return fail(401, 'unauthenticated', 'Sesión inválida.');
    if (!request.headers.get('idempotency-key')) return fail(422, 'validation_failed', 'Falta la clave de idempotencia.');
    const targetId = typeof params['accountId'] === 'string' ? params['accountId'] : '';
    if (actor.role !== 'SUPER_ADMIN' || targetId === actor.id) return fail(403, 'forbidden', 'No tienes permiso para esta acción.');
    const target = findMockAccountById(targetId);
    if (!target) return fail(404, 'not_found', 'No encontramos esa cuenta.');
    const body: unknown = await request.json().catch(() => null);
    const reason = stringField(body, 'reason').trim();
    if (reason.length < 10 || reason.length > 500) return fail(422, 'validation_failed', 'Escribe un motivo de 10 a 500 caracteres.');
    if (hasScenario('conflict')) return fail(409, 'last_super_admin', 'Debe quedar al menos un superadministrador activo con segundo factor.');
    return HttpResponse.json({ ...target, mfaEnabled: false, mfaEnrollmentOpen: true, recoveryCodesRemaining: 0 });
  }),

  http.post('*/api/v1/cp/auth/refresh', () => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    const cookie = readRefreshCookie();
    const accountId = cookie?.split(':')[0];
    if (!accountId || hasScenario('revoked') || hasScenario('unauthorized')) {
      writeRefreshCookie(null);
      return fail(401, 'unauthenticated', 'Sesión inválida.');
    }
    const session = sessionFor(accountId);
    if (!session) {
      writeRefreshCookie(null);
      return fail(401, 'unauthenticated', 'Sesión inválida.');
    }
    writeRefreshCookie(accountId);
    return HttpResponse.json(session);
  }),

  http.post('*/api/v1/cp/auth/logout', ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    if (!request.headers.get('authorization')?.startsWith(`Bearer ${ACCESS_PREFIX}`)) {
      return fail(401, 'unauthenticated', 'Sesión inválida.');
    }
    writeRefreshCookie(null);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get('*/api/v1/cp/auth/me', ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    const header = request.headers.get('authorization') ?? '';
    const accountId = header.startsWith(`Bearer ${ACCESS_PREFIX}`) ? header.slice(`Bearer ${ACCESS_PREFIX}`.length).split('.')[0] : undefined;
    const account = accountId ? findMockAccountById(accountId) : undefined;
    return account ? HttpResponse.json(account) : fail(401, 'unauthenticated', 'Sesión inválida.');
  }),
];
