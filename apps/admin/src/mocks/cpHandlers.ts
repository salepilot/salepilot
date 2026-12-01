import { http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { findMockAccountByEmail, findMockAccountById, MOCK_PASSWORD, MOCK_TOTP_CODE } from './accounts';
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

interface Challenge {
  accountId: string;
  expiresAt: number;
  attempts: number;
}
const challenges = new Map<string, Challenge>();
let rotation = 0;

const requestId = (): string => `req_mock_${Math.random().toString(36).slice(2, 9)}`;

const fail = (status: number, code: string, message: string, headers?: Record<string, string>) =>
  HttpResponse.json({ code, message, requestId: requestId() }, { status, ...(headers ? { headers } : {}) });

/** Escenarios que afectan a cualquier petición. */
const globalScenario = () => {
  if (hasScenario('offline')) return HttpResponse.error();
  if (hasScenario('server-error')) return fail(500, 'internal_server_error', 'Ocurrió un error inesperado. Inténtalo de nuevo.');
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
    if (hasScenario('rate-limit')) return fail(429, 'rate_limit_exceeded', 'Has realizado demasiadas solicitudes. Intenta de nuevo más tarde.', { 'Retry-After': RETRY_AFTER_SECONDS });
    const body = await credentialsBody(request);
    if (!body) return fail(422, 'validation_error', 'Datos inválidos.');
    const account = findMockAccountByEmail(body.email);
    // Mismo error para correo inexistente y contraseña incorrecta: no se revela si la cuenta existe.
    if (!account || body.password !== MOCK_PASSWORD || hasScenario('unauthorized')) {
      return fail(401, 'unauthenticated', 'Credenciales inválidas.');
    }
    const mfaToken = `mfa_${crypto.randomUUID()}`;
    challenges.set(mfaToken, { accountId: account.id, expiresAt: Date.now() + MFA_TTL_MS, attempts: 0 });
    return HttpResponse.json({ mfaToken, expiresIn: MFA_TTL_MS / 1000 });
  }),

  http.post('*/api/v1/cp/auth/mfa/verify', async ({ request }) => {
    const scenario = globalScenario();
    if (scenario) return scenario;
    if (hasScenario('rate-limit')) return fail(429, 'rate_limit_exceeded', 'Has realizado demasiadas solicitudes. Intenta de nuevo más tarde.', { 'Retry-After': RETRY_AFTER_SECONDS });
    const body: unknown = await request.json().catch(() => null);
    const token = body && typeof body === 'object' && 'mfaToken' in body && typeof body.mfaToken === 'string' ? body.mfaToken : '';
    const code = body && typeof body === 'object' && 'code' in body && typeof body.code === 'string' ? body.code : '';
    const challenge = challenges.get(token);
    if (!challenge || challenge.expiresAt < Date.now()) return fail(401, 'unauthenticated', 'Verificación inválida.');
    challenge.attempts += 1;
    if (challenge.attempts > MFA_MAX_ATTEMPTS) {
      challenges.delete(token);
      return fail(401, 'unauthenticated', 'Verificación inválida.');
    }
    if (code !== MOCK_TOTP_CODE || hasScenario('mfa-wrong')) return fail(401, 'unauthenticated', 'Verificación inválida.');
    challenges.delete(token);
    const session = sessionFor(challenge.accountId);
    if (!session) return fail(401, 'unauthenticated', 'Verificación inválida.');
    writeRefreshCookie(challenge.accountId);
    return HttpResponse.json(session);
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
