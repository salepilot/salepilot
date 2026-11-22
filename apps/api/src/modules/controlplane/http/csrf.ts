import type { FastifyInstance, FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import type { ControlGuardFactory } from '../../../http/contract/routeKit.js';
import { forbidden } from '../../../shared/errors.js';

/** Cabecera personalizada que solo el cliente del Control Plane envía: un formulario o una imagen entre sitios no puede fijarla. */
export const CP_CLIENT_HEADER = 'x-requested-with';
export const CP_CLIENT_HEADER_VALUE = 'SalePilot-Client';

const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Defensa anti-CSRF del Control Plane (capas, de la más robusta a la barata):
 * 1. Cookie `__Host-` + `SameSite=Strict` (ya existente).
 * 2. Cabecera personalizada `X-Requested-With: SalePilot-Client` en TODA petición que cambia estado: un origen ajeno solo
 *    puede enviarla con CORS y el servidor no la permite a orígenes fuera de la lista.
 * 3. Si llega `Origin`, debe estar en la lista exacta de orígenes permitidos (`CORS_ALLOWED_ORIGINS`) cuando hay lista.
 * Vive en `http`: es un asunto del protocolo, no del dominio. Falla cerrado con el 403 del catálogo de errores.
 */
export const createCsrfCheck =
  (allowedOrigins: readonly string[]): preHandlerAsyncHookHandler =>
  async (request: FastifyRequest) => {
    if (!STATE_CHANGING.has(request.method)) {
      return;
    }
    if (request.headers[CP_CLIENT_HEADER] !== CP_CLIENT_HEADER_VALUE) {
      throw forbidden();
    }
    const origin = request.headers.origin;
    if (origin !== undefined && allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) {
      throw forbidden();
    }
  };

/** Antepone la comprobación anti-CSRF al guard de cada operación del plano, incluidas las públicas (login, MFA, refresh). */
export const withCsrfCheck = (guardFor: ControlGuardFactory, allowedOrigins: readonly string[]): ControlGuardFactory => {
  const check = createCsrfCheck(allowedOrigins);
  return (permission) => {
    const inner = guardFor(permission);
    if (inner === null) {
      return check;
    }
    const combined: preHandlerAsyncHookHandler = async function (this: FastifyInstance, request, reply) {
      await check.call(this, request, reply);
      await inner.call(this, request, reply);
    };
    return combined;
  };
};
