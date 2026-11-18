import type { FastifyReply } from 'fastify';
import type { JsonResponse, RouteModule } from '../../../http/contract/routeKit.js';
import { unauthenticated } from '../../../shared/errors.js';
import {
  getProfile,
  login,
  logout,
  refresh,
  setPassword,
  switchTenant,
  type AuthDeps,
  type SetPasswordInput,
} from '../application/useCases.js';

export const REFRESH_COOKIE = 'refresh_token';
/** La cookie solo viaja a las rutas de autenticación, nunca al resto del API. */
const REFRESH_COOKIE_PATH = '/auth';

export interface AuthHttpOptions {
  cookieSecure: boolean;
}

export const createAuthRoutes =
  (deps: AuthDeps, options: AuthHttpOptions): RouteModule =>
  (app, kit) => {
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
      const input: SetPasswordInput =
        'currentPassword' in body
          ? { newPassword: body.newPassword, currentPassword: body.currentPassword }
          : { newPassword: body.newPassword, reauthCode: body.reauthCode };
      await setPassword(deps, request.auth, request.cookies[REFRESH_COOKIE], input);
      return reply.code(204).send();
    });
  };
