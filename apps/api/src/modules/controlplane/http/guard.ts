import { cpPermissionSchema, permissionsOf, type CpPermission } from '@salepilot/auth-rbac';
import type { FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import type { ControlGuardFactory } from '../../../http/contract/routeKit.js';
import { forbidden, unauthenticated } from '../../../shared/errors.js';
import type { CpRequestContext } from '../domain/types.js';
import type { CpAccessTokens, CpAccountStore } from '../application/ports.js';

declare module 'fastify' {
  interface FastifyRequest {
    /** Cuenta del Control Plane autenticada; `null` en rutas públicas del plano. Sale del token y de la base. */
    cp: CpRequestContext | null;
  }
}

export interface CpGuardDeps {
  tokens: CpAccessTokens;
  accounts: CpAccountStore;
}

const bearer = (header: string | undefined): string | null => header?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;

/**
 * Guard del Control Plane. Verifica el token (audiencia `cp`, con MFA), vuelve a leer la cuenta en la base (un cambio de
 * rol, una baja o una cuenta deshabilitada rigen ya, no al vencer el token) y exige el permiso de la operación. Todo
 * en el servidor: ocultar algo en apps/admin es solo UX.
 *
 * Aquí solo se comprueba el permiso. El alcance (global o por negocio) depende del recurso: cada manejador lo evalúa
 * con `requireScope` cuando el recurso pertenece a un negocio.
 */
const createGuard =
  (deps: CpGuardDeps, permission: CpPermission | null): preHandlerAsyncHookHandler =>
  async (request) => {
    const token = bearer(request.headers.authorization);
    const claims = token ? await deps.tokens.verify(token) : null;
    if (claims === null) {
      throw unauthenticated();
    }
    const account = await deps.accounts.findById(claims.sub);
    // Sin TOTP (segundo factor restablecido) el access token vigente deja de servir de inmediato, no al vencer.
    if (account === null || account.disabled || account.totpSecretEnc === null) {
      throw unauthenticated();
    }
    const context: CpRequestContext = {
      account,
      principal: {
        accountId: account.id,
        role: account.role,
        extraPermissions: account.extraPermissions,
        scopes: account.scopes,
      },
    };
    if (permission !== null && !permissionsOf(context.principal).has(permission)) {
      throw forbidden();
    }
    request.cp = context;
  };

/** Traduce `x-cp-permission` en guard: `public` sin guard, `session` solo sesión, y un permiso del catálogo cerrado. */
export const createControlGuardFactory =
  (deps: CpGuardDeps): ControlGuardFactory =>
  (value) => {
    if (value === 'public') {
      return null;
    }
    if (value === 'session') {
      return createGuard(deps, null);
    }
    // Un permiso que no está en el catálogo es un error del contrato: falla al arrancar, no abre la ruta.
    return createGuard(deps, cpPermissionSchema.parse(value));
  };

/** La cuenta autenticada de la petición; 401 si el guard no corrió (error de composición, nunca una ruta abierta). */
export const requireCp = (request: FastifyRequest): CpRequestContext => {
  if (!request.cp) {
    throw unauthenticated();
  }
  return request.cp;
};
