import { z } from 'zod';
import { isHttpMethod, isRecord, type ContractDocument, type HttpMethod } from './loader.js';

export const ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
export type Role = (typeof ROLES)[number];

const cpPermissionSchema = z.string().min(1);
const rolesSchema =z.array(z.enum(['public', ...ROLES])).min(1);

export interface Operation {
  operationId: string;
  method: HttpMethod;
  /** Ruta con la sintaxis de Fastify (`/team/members/:id`). */
  path: string;
  /** `null` si la operación es pública (no exige sesión). */
  roles: readonly Role[] | null;
  /**
   * `data` = API del panel y la tienda (se registra con `RouteKit.define` y `x-roles`). `control` = Control Plane
   * (`/cp/*`, permiso en `x-cp-permission`): nunca se registra con el guard del panel; la etapa 2 lo hace con su
   * propio guard. Para `control`, `roles` es `[]` (nadie del panel pasa), jamás `null` (que significa pública).
   */
  plane: 'data' | 'control';
  /** Permiso del Control Plane que exige la operación (`x-cp-permission`); `public` (sin sesión) o `session` (cualquier sesión del Control Plane) como valores especiales. */
  cpPermission: string | null; // null solo en operaciones del plano de datos
  bodySchema: unknown;
  /** Falso si el contrato declara el cuerpo como opcional: sin cuerpo, la petición es válida. */
  bodyRequired: boolean;
  querySchema: unknown;
  paramsSchema: unknown;
}

const toFastifyPath = (path: string): string => path.replace(/\{([^}]+)\}/g, ':$1');

interface ParameterSchemas {
  querySchema: unknown;
  paramsSchema: unknown;
}

const objectSchema = (entries: ReadonlyArray<{ name: string; required: boolean; schema: unknown }>): unknown =>
  entries.length === 0
    ? undefined
    : {
        type: 'object',
        properties: Object.fromEntries(entries.map((entry) => [entry.name, entry.schema])),
        required: entries.filter((entry) => entry.required).map((entry) => entry.name),
      };

const parameterSchemas = (parameters: unknown): ParameterSchemas => {
  const list = Array.isArray(parameters) ? parameters : [];
  const query: Array<{ name: string; required: boolean; schema: unknown }> = [];
  const params: Array<{ name: string; required: boolean; schema: unknown }> = [];
  for (const parameter of list) {
    if (!isRecord(parameter) || typeof parameter.name !== 'string') {
      continue;
    }
    const entry = { name: parameter.name, required: parameter.required === true, schema: parameter.schema ?? {} };
    if (parameter.in === 'query') {
      query.push(entry);
    } else if (parameter.in === 'path') {
      params.push({ ...entry, required: true });
    }
  }
  return { querySchema: objectSchema(query), paramsSchema: objectSchema(params) };
};

const jsonBodySchema = (requestBody: unknown): unknown => {
  if (!isRecord(requestBody) || !isRecord(requestBody.content)) {
    return undefined;
  }
  const json = requestBody.content['application/json'];
  return isRecord(json) ? json.schema : undefined;
};

/** Lee todas las operaciones del contrato; falla si alguna no declara `operationId` o `x-roles`. */
export const listOperations = (doc: ContractDocument): Operation[] => {
  const operations: Operation[] = [];
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const [method, operation] of Object.entries(item)) {
      if (!isHttpMethod(method) || !isRecord(operation)) {
        continue;
      }
      const operationId = z.string().min(1).parse(operation.operationId);
      const isControl = path.startsWith('/cp/');
      if (isControl && operation['x-roles'] !== undefined) {
        throw new Error(`${operationId}: una operación /cp/* declara x-cp-permission, no x-roles.`);
      }
      const cpPermission = isControl ? cpPermissionSchema.nullable().parse(operation['x-cp-permission'] ?? null) : null;
      const declared = isControl ? [] : rolesSchema.parse(operation['x-roles']);
      const roles = isControl
        ? []
        : declared.includes('public')
          ? null
          : declared.filter((role): role is Role => role !== 'public');
      const parameters = parameterSchemas(operation.parameters);
      operations.push({
        operationId,
        method,
        path: toFastifyPath(path),
        roles,
        plane: isControl ? 'control' : 'data',
        cpPermission,
        bodySchema: jsonBodySchema(operation.requestBody),
        bodyRequired: isRecord(operation.requestBody) && operation.requestBody.required === true,
        querySchema: parameters.querySchema,
        paramsSchema: parameters.paramsSchema,
      });
    }
  }
  return operations;
};
