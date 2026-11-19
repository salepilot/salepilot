import type { operations } from '@salepilot/contract';
import type { FastifyInstance, FastifyReply, FastifyRequest, HTTPMethods, preHandlerAsyncHookHandler, preValidationAsyncHookHandler } from 'fastify';
import { forbidden, unauthenticated } from '../../shared/errors.js';
import type { AccessTokenService, MembershipCheck } from '../../modules/auth/application/ports.js';
import type { AuthContext } from '../../modules/auth/domain/types.js';
import { apiPrefix, type ContractDocument, type HttpMethod } from './loader.js';
import { listOperations, type Operation } from './operations.js';
import { createContractValidators, type ContractValidators } from './validators.js';

declare module 'fastify' {
  interface FastifyRequest {
    /** Quién hace la petición; `null` en rutas públicas. Sale del token, nunca del cuerpo. */
    auth: AuthContext | null;
  }
}

export type OperationId = keyof operations;

/** Cuerpo JSON de la petición, tal como lo declara el contrato (`unknown` si la operación no tiene cuerpo). */
export type RequestBody<Id extends OperationId> = operations[Id] extends {
  requestBody: { content: { 'application/json': infer Body } };
}
  ? Body
  : unknown;

/** Cuerpo JSON de la respuesta con el estado indicado, tal como lo declara el contrato. */
export type JsonResponse<Id extends OperationId, Status extends number> = operations[Id]['responses'] extends {
  [Key in Status]: { content: { 'application/json': infer Body } };
}
  ? Body
  : never;

export type OperationHandler<Id extends OperationId> = (
  request: FastifyRequest<{ Body: RequestBody<Id> }>,
  reply: FastifyReply,
) => Promise<unknown>;

export interface RouteKit {
  /** Prefijo común de las rutas del contrato (`/api/v1`). */
  prefix: string;
  validators: ContractValidators;
  /** Registra una operación del contrato: ruta, validación, sesión y roles salen de `api/openapi.yaml`. */
  define: <Id extends OperationId>(app: FastifyInstance, id: Id, handler: OperationHandler<Id>) => void;
}

export type RouteModule = (app: FastifyInstance, kit: RouteKit) => void;

const METHODS: Readonly<Record<HttpMethod, HTTPMethods>> = {
  get: 'GET',
  post: 'POST',
  put: 'PUT',
  patch: 'PATCH',
  delete: 'DELETE',
};

const bearerToken = (header: string | undefined): string | null => {
  const match = header?.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
};

/**
 * Único punto donde se aplica `x-roles`: verifica el token y que el rol de la sesión esté permitido.
 * Se ejecuta antes de leer el cuerpo, así una petición sin sesión no gasta validación.
 */
const createGuard =
  (
    accessTokens: AccessTokenService,
    allowedRoles: Operation['roles'],
    memberships: MembershipCheck | undefined,
  ): preHandlerAsyncHookHandler =>
  async (request) => {
    const token = bearerToken(request.headers.authorization);
    const verified = token ? await accessTokens.verify(token) : null;
    if (!verified) {
      throw unauthenticated();
    }
    // El rol del token puede tener hasta 15 minutos de retraso: se vuelve a leer la pertenencia. Quien ya no
    // pertenece al negocio o está deshabilitada recibe 401; el rol vigente es el que se compara con `x-roles`.
    const currentRole = memberships ? await memberships.currentRole(verified.tenantId, verified.userId) : verified.role;
    if (currentRole === null) {
      throw unauthenticated();
    }
    if (allowedRoles && !allowedRoles.includes(currentRole)) {
      throw forbidden();
    }
    request.auth = { ...verified, role: currentRole };
  };

const emptyBodyAsObject: preValidationAsyncHookHandler = async (request) => {
  if (request.body === undefined || request.body === null) {
    request.body = {};
  }
};

export const createRouteKit = (
  doc: ContractDocument,
  accessTokens: AccessTokenService,
  memberships?: MembershipCheck,
): RouteKit => {
  const validators = createContractValidators(doc);
  const prefix = apiPrefix(doc);
  const byId = new Map(listOperations(doc).map((operation) => [operation.operationId, operation]));

  return {
    prefix,
    validators,
    define: (app, id, handler) => {
      const operation = byId.get(id);
      if (!operation) {
        throw new Error(`La operación ${id} no existe en el contrato.`);
      }
      app.route({
        method: METHODS[operation.method],
        url: `${prefix}${operation.path}`,
        schema: {
          body: operation.bodySchema,
          querystring: operation.querySchema,
          params: operation.paramsSchema,
        },
        // Un cuerpo opcional ausente se valida como objeto vacío: el esquema decide qué campos son obligatorios.
        preValidation: operation.bodySchema !== undefined && !operation.bodyRequired ? [emptyBodyAsObject] : [],
        onRequest: operation.roles ? [createGuard(accessTokens, operation.roles, memberships)] : [],
        handler,
      });
    },
  };
};
