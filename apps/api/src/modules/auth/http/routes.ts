import type { FastifyReply } from 'fastify';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import { completeSignup, SIGNUP_SESSION_SECONDS, verifySignupCode, type SignupDeps } from '../application/signupUseCases.js';
import {
  requestCode,
  resetPassword,
  setPasswordWithCode,
  verifyLoginCode,
  type ResetPasswordInput,
} from '../application/otpUseCases.js';
import { getProfile, login, logout, refresh, setPassword, switchTenant } from '../application/useCases.js';

/** Con HTTPS la cookie lleva el prefijo `__Secure-` que exige el contrato; en desarrollo local sobre http no puede. */
const cookieNameFor = (secure: boolean): string => (secure ? '__Secure-refresh' : 'refresh');
/** El prefijo `__Host-` exige HTTPS, `Path=/` y ausencia de `Domain`; en desarrollo sobre http no puede usarse. */
const signupCookieNameFor = (secure: boolean): string => (secure ? '__Host-signup_session' : 'signup_session');

export interface AuthHttpOptions {
  cookieSecure: boolean;
}

export const createAuthRoutes =
  (deps: SignupDeps, options: AuthHttpOptions): RouteModule =>
  (app, kit) => {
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

    kit.define(app, 'authLogin', async (request, reply) => {
      const { email, password } = request.body;
      const session = await login(deps, { email, password });
      setRefreshCookie(reply, session.refreshToken, session.refreshExpiresAt);
      const body: JsonResponse<'authLogin', 200> = { accessToken: session.accessToken, user: session.user };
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

    kit.define(app, 'authLogout', async (request, reply) => {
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

    kit.define(app, 'authRequestOtp', async (request, reply) => {
      const { email, captchaToken } = request.body;
      await requestCode(deps, 'login', { email, captchaToken, remoteIp: request.ip });
      const body: JsonResponse<'authRequestOtp', 202> = { message: 'Si el correo puede recibir un código, lo enviaremos.' };
      return reply.code(202).send(body);
    });

    kit.define(app, 'authVerifyOtp', async (request, reply) => {
      const { email, code } = request.body;
      const session = await verifyLoginCode(deps, { email, code });
      setRefreshCookie(reply, session.refreshToken, session.refreshExpiresAt);
      const body: JsonResponse<'authVerifyOtp', 200> = {
        accessToken: session.accessToken,
        expiresIn: session.expiresIn,
        user: session.user,
      };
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
  };
