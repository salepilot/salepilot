import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import { completeGoogle, deleteIdentity, startGoogle, type GoogleOutcome } from '../application/googleUseCases.js';
import { throttleKey, type IdentityDeps } from '../application/identityDeps.js';
import {
  createPasskey,
  deletePasskey,
  listPasskeys,
  passkeyLogin,
  passkeyLoginOptions,
  passkeyRegistrationOptions,
  renamePasskey,
} from '../application/passkeyUseCases.js';
import { confirmTotp, disableTotp, mfaStatus, regenerateRecoveryCodes, setupTotp, verifyMfa, type FactorProof } from '../application/mfaUseCases.js';
import { OAUTH_POLICY } from '../domain/identityPolicy.js';
import { completeSignup, SIGNUP_SESSION_SECONDS, verifySignupCode } from '../application/signupUseCases.js';
import {
  reauthenticateWithSession,
  requireReauth,
  requestCode,
  resetPassword,
  setPasswordWithCode,
  verifyLoginCode,
  type ResetPasswordInput,
} from '../application/otpUseCases.js';
import { getProfile, login, logout, refresh, setPassword, switchTenant, type AccessOutcome, type UserSession } from '../application/useCases.js';

/** Con HTTPS la cookie lleva el prefijo `__Secure-` que exige el contrato; en desarrollo local sobre http no puede. */
const cookieNameFor = (secure: boolean): string => (secure ? '__Secure-refresh' : 'refresh');
/** El prefijo `__Host-` exige HTTPS, `Path=/` y ausencia de `Domain`; en desarrollo sobre http no puede usarse. */
const signupCookieNameFor = (secure: boolean): string => (secure ? '__Host-signup_session' : 'signup_session');

/** Misma regla que la cookie de alta: `__Host-` exige HTTPS, `Path=/` y ausencia de `Domain`. */
const oauthCookieNameFor = (secure: boolean): string => (secure ? '__Host-oauth_state' : 'oauth_state');

const mfaCookieNameFor = (secure: boolean): string => (secure ? '__Host-mfa_challenge' : 'mfa_challenge');

/** El contrato ya garantizó que viene exactamente una de las dos variantes. */
const proofOf = (body: { code: string } | { recoveryCode: string }): FactorProof =>
  'recoveryCode' in body ? { recoveryCode: body.recoveryCode } : { code: body.code };

const googleStartQuery = z.object({ intent: z.enum(['login', 'signup']) });
const googleCallbackQuery = z.object({
  code: z.string().optional(),
  state: z.string().optional(),
  error: z.string().optional(),
});
const optionalEmailBody = z.object({ email: z.string().optional() }).nullish();
const idParams =z.object({ id: z.string().min(1) });

/** Cabecera `X-Reauth-Token`; sin ella (o repetida) se devuelve '', que `requireReauth` rechaza con 403 `reauth_required`. */
const reauthHeader = (headers: Record<string, string | string[] | undefined>): string => {
  const value = headers['x-reauth-token'];
  return typeof value === 'string' ? value : '';
};

/** Pantalla del front que recibe el retorno de Google cuando no hay otra a la que volver. */
const RETURN_SCREEN = '/acceso/retorno';

export interface AuthHttpOptions {
  cookieSecure: boolean;
  /** Dirección del panel (`APP_BASE_URL`): el callback redirige allí con el catálogo cerrado. */
  appBaseUrl: string;
}

export const createAuthRoutes =
  (deps: IdentityDeps, options: AuthHttpOptions): RouteModule =>
  (app, kit) => {
    const OAUTH_COOKIE = oauthCookieNameFor(options.cookieSecure);
    const setOAuthCookie = (reply: FastifyReply, binding: string): void => {
      reply.setCookie(OAUTH_COOKIE, binding, {
        httpOnly: true,
        secure: options.cookieSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: OAUTH_POLICY.stateTtlMinutes * 60,
      });
    };
    /** La URL solo lleva un estado y un motivo de un catálogo cerrado: nunca tokens, correos ni ids. */
    const frontLocation = (path: string, status: 'ok' | 'new' | 'error', reason: string): string =>
      `${options.appBaseUrl}${path}?status=${status}&reason=${reason}`;
    const REFRESH_COOKIE = cookieNameFor(options.cookieSecure);
    /** La cookie solo viaja a las rutas de autenticación, nunca al resto del API. */
    const REFRESH_COOKIE_PATH = `${kit.prefix}/auth`;
    const SIGNUP_COOKIE = signupCookieNameFor(options.cookieSecure);
    const setRefreshCookie = (reply: FastifyReply, token: string, expires: Date): void => {
      reply.setCookie(REFRESH_COOKIE, token, {
        httpOnly: true,
        secure: options.cookieSecure,
        sameSite: 'lax',
        path: REFRESH_COOKIE_PATH,
        expires,
      });
    };

    const MFA_COOKIE = mfaCookieNameFor(options.cookieSecure);
    /** Corta, HttpOnly y de un solo uso: el reto nunca viaja en la URL ni queda al alcance de JavaScript. */
    const setMfaCookie = (reply: FastifyReply, token: string, maxAge: number): void => {
      reply.setCookie(MFA_COOKIE, token, { httpOnly: true, secure: options.cookieSecure, sameSite: 'lax', path: '/', maxAge });
    };
    const startSessionReply = (reply: FastifyReply, session: UserSession) => {
      setRefreshCookie(reply, session.refreshToken, session.refreshExpiresAt);
      return { accessToken: session.accessToken, expiresIn: session.expiresIn, user: session.user };
    };
    const challengeReply = (reply: FastifyReply, outcome: Extract<AccessOutcome, { kind: 'mfa' }>) => {
      setMfaCookie(reply, outcome.challengeToken, outcome.expiresIn);
      const body: JsonResponse<'authLogin', 202> = { mfaRequired: true, expiresIn: outcome.expiresIn };
      return reply.code(202).send(body);
    };

    kit.define(app, 'authLogin', async (request, reply) => {
      const { email, password } = request.body;
      const outcome = await login(deps, { email, password, ip: request.ip });
      if (outcome.kind === 'mfa') return challengeReply(reply, outcome);
      setRefreshCookie(reply, outcome.refreshToken, outcome.refreshExpiresAt);
      const body: JsonResponse<'authLogin', 200> = { accessToken: outcome.accessToken, user: outcome.user };
      return body;
    });

    kit.define(app, 'authRefresh', async (request, reply) => {
      const session = await refresh(deps, request.cookies[REFRESH_COOKIE]);
      setRefreshCookie(reply, session.refreshToken, session.refreshExpiresAt);
      const body: JsonResponse<'authRefresh', 200> = {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
      };
      return body;
    });

    // Se autentica con la cookie: cerrar sesión debe funcionar aunque el access token ya haya vencido (inactividad).
    kit.define(app, 'authLogout', async (request, reply) => {
      if (!request.cookies[REFRESH_COOKIE]) throw unauthenticated();
      await logout(deps, request.cookies[REFRESH_COOKIE]);
      reply.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
      const body: JsonResponse<'authLogout', 200> = { message: 'Sesión cerrada correctamente.' };
      return body;
    });

    kit.define(app, 'authMe', async (request) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const body: JsonResponse<'authMe', 200> = await getProfile(deps, request.auth);
      return body;
    });

    kit.define(app, 'authSwitchTenant', async (request, reply) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const session = await switchTenant(deps, request.auth, request.body.tenantId, request.cookies[REFRESH_COOKIE]);
      setRefreshCookie(reply, session.refreshToken, session.refreshExpiresAt);
      const body: JsonResponse<'authSwitchTenant', 200> = {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        activeTenantId: session.activeTenantId,
      };
      return body;
    });

    kit.define(app, 'authSetPassword', async (request, reply) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const { body } = request;
      // El contrato admite una de dos variantes; el esquema ya garantizó que viene exactamente una.
      if ('currentPassword' in body) {
        await setPassword(deps, request.auth, request.cookies[REFRESH_COOKIE], {
          newPassword: body.newPassword,
          currentPassword: body.currentPassword,
        });
      } else {
        await setPasswordWithCode(deps, request.auth, request.cookies[REFRESH_COOKIE], {
          newPassword: body.newPassword,
          reauthCode: body.reauthCode,
        });
      }
      return reply.code(204).send();
    });

    kit.define(app, 'authReauth', async (request, reply) => {
      const { body } = request;
      const { reauthToken, expiresIn, session } = await reauthenticateWithSession(
        deps,
        request.cookies[REFRESH_COOKIE],
        'currentPassword' in body ? { currentPassword: body.currentPassword } : { reauthCode: body.reauthCode },
      );
      setRefreshCookie(reply, session.refreshToken, session.refreshExpiresAt);
      const response: JsonResponse<'authReauth', 200> = {
        reauthToken,
        expiresIn,
        accessToken: session.accessToken,
        accessExpiresIn: session.expiresIn,
      };
      return response;
    });

    kit.define(app, 'authRequestOtp', async (request, reply) => {
      const { email, captchaToken } = request.body;
      await requestCode(deps, 'login', { email, captchaToken, remoteIp: request.ip });
      const body: JsonResponse<'authRequestOtp', 202> = { message: 'Si el correo puede recibir un código, lo enviaremos.' };
      return reply.code(202).send(body);
    });

    kit.define(app, 'authVerifyOtp', async (request, reply) => {
      const { email, code } = request.body;
      const outcome = await verifyLoginCode(deps, { email, code });
      if (outcome.kind === 'mfa') return challengeReply(reply, outcome);
      const body: JsonResponse<'authVerifyOtp', 200> = startSessionReply(reply, outcome);
      return body;
    });

    kit.define(app, 'authSignup', async (request, reply) => {
      const { email, captchaToken } = request.body;
      await requestCode(deps, 'signup', { email, captchaToken, remoteIp: request.ip });
      const body: JsonResponse<'authSignup', 202> = { message: 'Si el correo puede recibir un código, lo enviaremos.' };
      return reply.code(202).send(body);
    });

    kit.define(app, 'authVerifySignupCode', async (request, reply) => {
      const token = await verifySignupCode(deps, request.body);
      // Cookie corta y de un solo uso: viaja a todo el sitio (`Path=/` exigido por el prefijo `__Host-`).
      reply.setCookie(SIGNUP_COOKIE, token, {
        httpOnly: true,
        secure: options.cookieSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: SIGNUP_SESSION_SECONDS,
      });
      return reply.code(204).send();
    });

    kit.define(app, 'authCompleteSignup', async (request, reply) => {
      const { fullName, businessName, password, invitationToken } = request.body;
      const session = await completeSignup(deps, request.cookies[SIGNUP_COOKIE], {
        fullName,
        businessName,
        password,
        invitationToken,
      });
      reply.clearCookie(SIGNUP_COOKIE, { path: '/' });
      setRefreshCookie(reply, session.refreshToken, session.refreshExpiresAt);
      const body: JsonResponse<'authCompleteSignup', 201> = {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        user: session.user,
      };
      return reply.code(201).send(body);
    });

    kit.define(app, 'authForgotPassword', async (request, reply) => {
      const { email, captchaToken } = request.body;
      await requestCode(deps, 'password_reset', { email, captchaToken, remoteIp: request.ip });
      const body: JsonResponse<'authForgotPassword', 202> = {
        message: 'Si el correo puede recibir instrucciones, las enviaremos.',
      };
      return reply.code(202).send(body);
    });

    kit.define(app, 'authResetPassword', async (request) => {
      const { body } = request;
      const input: ResetPasswordInput =
        'token' in body
          ? { token: body.token, newPassword: body.newPassword }
          : { email: body.email, code: body.code, newPassword: body.newPassword };
      await resetPassword(deps, input);
      const response: JsonResponse<'authResetPassword', 200> = { message: 'Contraseña actualizada correctamente.' };
      return response;
    });

    // --- Verificación en dos pasos (TOTP) ---

    kit.define(app, 'authMfaStatus', async (request) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const body: JsonResponse<'authMfaStatus', 200> = await mfaStatus(deps, request.auth);
      return body;
    });

    kit.define(app, 'authMfaVerify', async (request, reply) => {
      const session = await verifyMfa(deps, { challengeToken: request.cookies[MFA_COOKIE], proof: proofOf(request.body), ip: request.ip });
      reply.clearCookie(MFA_COOKIE, { path: '/' });
      const body: JsonResponse<'authMfaVerify', 200> = startSessionReply(reply, session);
      return body;
    });

    kit.define(app, 'authMfaTotpSetup', async (request) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const body: JsonResponse<'authMfaTotpSetup', 200> = await setupTotp(deps, request.auth, request.body.reauthToken);
      return body;
    });

    kit.define(app, 'authMfaTotpConfirm', async (request) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const body: JsonResponse<'authMfaTotpConfirm', 200> = await confirmTotp(deps, request.auth, request.cookies[REFRESH_COOKIE], request.body.code);
      return body;
    });

    kit.define(app, 'authMfaTotpDisable', async (request, reply) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const { reauthToken } = request.body;
      await disableTotp(deps, request.auth, request.cookies[REFRESH_COOKIE], { reauthToken, proof: proofOf(request.body) });
      return reply.code(204).send();
    });

    kit.define(app, 'authMfaRecoveryCodes', async (request) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const { reauthToken } = request.body;
      const body: JsonResponse<'authMfaRecoveryCodes', 200> = await regenerateRecoveryCodes(deps, request.auth, { reauthToken, proof: proofOf(request.body) });
      return body;
    });

    // --- Google (OAuth 2.0 + PKCE + OpenID Connect) ---

    kit.define(app, 'authGoogleStart', async (request, reply) => {
      const { intent } = googleStartQuery.parse(request.query);
      const started = await startGoogle(deps, { intent, userId: null });
      setOAuthCookie(reply, started.binding);
      return reply.redirect(started.authorizationUrl, 302);
    });

    kit.define(app, 'authGoogleLink', async (request, reply) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      requireReauth(deps, request.auth, request.body.reauthToken);
      const started = await startGoogle(deps, { intent: 'link', userId: request.auth.userId });
      setOAuthCookie(reply, started.binding);
      const body: JsonResponse<'authGoogleLink', 200> = { authorizationUrl: started.authorizationUrl };
      return body;
    });

    kit.define(app, 'authGoogleCallback', async (request, reply) => {
      const query = googleCallbackQuery.parse(request.query);
      // La cookie de enlace sirve una sola vez, también si el flujo falla.
      const binding = request.cookies[OAUTH_COOKIE];
      reply.clearCookie(OAUTH_COOKIE, { path: '/' });

      let outcome: GoogleOutcome;
      try {
        outcome = await completeGoogle(deps, {
          code: query.code,
          state: query.state,
          providerError: query.error,
          binding,
          throttle: throttleKey(deps, request.ip),
        });
      } catch {
        // Un fallo interno (por ejemplo, la base) también se convierte en la redirección cerrada, sin detalle.
        request.log.warn('El retorno de Google no se pudo completar.');
        outcome = { kind: 'failed', reason: 'oauth_failed' };
      }

      switch (outcome.kind) {
        case 'access':
          if (outcome.access.kind === 'mfa') {
            setMfaCookie(reply, outcome.access.challengeToken, outcome.access.expiresIn);
            return reply.redirect(frontLocation(RETURN_SCREEN, 'ok', 'mfa_required'), 302);
          }
          setRefreshCookie(reply, outcome.access.refreshToken, outcome.access.refreshExpiresAt);
          return reply.redirect(frontLocation(RETURN_SCREEN, 'ok', 'login'), 302);
        case 'linked':
          return reply.redirect(frontLocation(RETURN_SCREEN, 'ok', 'identity_linked'), 302);
        case 'signup':
          reply.setCookie(SIGNUP_COOKIE, outcome.signupToken, {
            httpOnly: true,
            secure: options.cookieSecure,
            sameSite: 'lax',
            path: '/',
            maxAge: SIGNUP_SESSION_SECONDS,
          });
          return reply.redirect(frontLocation(RETURN_SCREEN, 'new', 'google_signup_required'), 302);
        case 'failed':
          return reply.redirect(frontLocation(RETURN_SCREEN, 'error', outcome.reason), 302);
      }
    });

    kit.define(app, 'authDeleteIdentity', async (request, reply) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      requireReauth(deps, request.auth, reauthHeader(request.headers));
      const { id } = idParams.parse(request.params);
      await deleteIdentity(deps, request.auth.userId, id);
      return reply.code(204).send();
    });

    // --- Passkeys (WebAuthn) ---

    kit.define(app, 'authPasskeyOptions', async (request) => {
      // El cuerpo es opcional: sin él (o vacío) la ceremonia usa credenciales detectables.
      const email = optionalEmailBody.safeParse(request.body);
      const result = await passkeyLoginOptions(deps, { email: email.success ? email.data?.email : undefined, ip: request.ip });
      const body: JsonResponse<'authPasskeyOptions', 200> = result;
      return body;
    });

    kit.define(app, 'authPasskeyVerify', async (request, reply) => {
      const { challengeId, credential } = request.body;
      const outcome = await passkeyLogin(deps, { challengeId, credential, ip: request.ip });
      if (outcome.kind === 'mfa') return challengeReply(reply, outcome);
      const body: JsonResponse<'authPasskeyVerify', 200> = startSessionReply(reply, outcome);
      return body;
    });

    kit.define(app, 'authListPasskeys', async (request) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const body: JsonResponse<'authListPasskeys', 200> = { items: await listPasskeys(deps, request.auth) };
      return body;
    });

    kit.define(app, 'authPasskeyRegistrationOptions', async (request) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      requireReauth(deps, request.auth, request.body.reauthToken);
      const body: JsonResponse<'authPasskeyRegistrationOptions', 200> = await passkeyRegistrationOptions(deps, request.auth, {
        ip: request.ip,
      });
      return body;
    });

    kit.define(app, 'authCreatePasskey', async (request, reply) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const { challengeId, name, credential } = request.body;
      const body: JsonResponse<'authCreatePasskey', 201> = await createPasskey(deps, request.auth, {
        challengeId,
        name,
        credential,
        ip: request.ip,
      });
      return reply.code(201).send(body);
    });

    kit.define(app, 'authRenamePasskey', async (request) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      const { id } = idParams.parse(request.params);
      const body: JsonResponse<'authRenamePasskey', 200> = await renamePasskey(deps, request.auth, id, request.body.name);
      return body;
    });

    kit.define(app, 'authDeletePasskey', async (request, reply) => {
      if (!request.auth) {
        throw unauthenticated();
      }
      requireReauth(deps, request.auth, reauthHeader(request.headers));
      const { id } = idParams.parse(request.params);
      await deletePasskey(deps, request.auth, id);
      return reply.code(204).send();
    });
  };
