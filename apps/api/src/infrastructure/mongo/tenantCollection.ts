import type {
  Collection,
  AggregateOptions,
  CountDocumentsOptions,
  DeleteOptions,
  DeleteResult,
  Db,
  Document,
  Filter,
  FindCursor,
  FindOneAndDeleteOptions,
  FindOneAndUpdateOptions,
  FindOptions,
  InsertOneOptions,
  InsertOneResult,
  OptionalUnlessRequiredId,
  UpdateFilter,
  UpdateOptions,
  UpdateResult,
  WithId,
  WithoutId,
  AggregationCursor,
  ReplaceOptions,
} from 'mongodb';

/**
 * Aislamiento por tenant estructural: todo repositorio de negocio obtiene su colección por aquí y trabaja siempre sobre
 * `forTenant(tenantId)`. El envoltorio antepone `tenantId` a todo filtro, lo fija en toda inserción y abre toda agregación
 * con `$match: { tenantId }`; el filtro del llamador no puede sustituirlo. El acceso directo a `Collection` queda solo en
 * las colecciones globales de `GLOBAL_COLLECTIONS` (y la regla de lint de `eslint.config.js` lo impide en el resto).
 */

/**
 * Lista cerrada de colecciones globales: sin dueño de negocio (se consultan antes de conocer el negocio o por el equipo de
 * plataforma): usuarios, trabajos, limitador de tasa, y las de identidad previas al inicio de sesión y del control plane.
 * PROPUESTA (ajustable): ver docs/backend/decisiones.md (R1).
 */
export const GLOBAL_COLLECTIONS = [
  'users',
  'tenants',
  'auth_codes',
  'auth_code_requests',
  'login_attempts',
  'oauth_states',
  'channel_connect_sessions',
  'passkeys',
  'webauthn_challenges',
  'signup_sessions',
  'terms_acceptances',
  'jobs',
  'job_locks',
  'job_state',
  'rate_limits',
  'counters',
  'cp_accounts',
  'cp_sessions',
  'cp_mfa_challenges',
  'cp_audit',
  'cp_idempotency',
  'plan_catalog',
  'cp_flags',
  'cp_sandbox',
  'cp_design_drafts',
  'cp_design_versions',
  'cp_design_state',
] as const;

/**
 * Colecciones de negocio que la identidad o el control plane consultan sin conocer aún el negocio (membresías de un usuario, token de refresco
 * por hash, suscripciones del control plane). El módulo dueño las usa con `tenantCollection`; `auth` y `controlplane`
 * las leen con `globalCollection`.
 */
export const PLATFORM_SHARED_COLLECTIONS = ['memberships', 'refresh_tokens', 'subscriptions', 'orders', 'messages', 'team_invitations'] as const;

const GLOBAL_NAMES: readonly string[] = [...GLOBAL_COLLECTIONS, ...PLATFORM_SHARED_COLLECTIONS];

/** Acceso directo a `Collection`, solo para las colecciones declaradas arriba; cualquier otra lanza. */
export const globalCollection = <T extends Document>(db: Db, name: string): Collection<T> => {
  if (!GLOBAL_NAMES.includes(name)) throw new TenantScopeError(`«${name}» es una colección de negocio: use tenantCollection.`);
  return db.collection<T>(name);
};

/** Etapas de agregación que leen o escriben fuera de la colección acotada: no se admiten dentro de un alcance de tenant. */
const FORBIDDEN_STAGES = ['$lookup', '$graphLookup', '$unionWith', '$out', '$merge'] as const;

export class TenantScopeError extends Error {}

const assertTenantId = (tenantId: string): string => {
  if (typeof tenantId !== 'string' || tenantId.length === 0) throw new TenantScopeError('tenantId obligatorio en una consulta de negocio.');
  return tenantId;
};

/** Estrecha un valor construido por el envoltorio al tipo de filtro del driver; el contenido ya fue acotado arriba. */
const isFilterOf = <T extends Document>(value: unknown): value is Filter<T> => typeof value === 'object' && value !== null;
const isInsertOf = <T extends Document>(value: unknown): value is OptionalUnlessRequiredId<T> => typeof value === 'object' && value !== null;
const isUpdateOf = <T extends Document>(value: unknown): value is UpdateFilter<T> => typeof value === 'object' && value !== null;

const scopedFilter = <T extends Document>(tenantId: string, filter: Filter<T>): Filter<T> => {
  assertTenantId(tenantId);
  const existing: unknown = filter['tenantId'];
  // Sin `tenantId` propio (o con el mismo) se fusiona: un upsert no puede deducir el documento si el campo aparece dos veces.
  // Con otro valor se encadena con `$and`: el filtro del llamador no puede sustituir el alcance y no encuentra nada.
  const combined: Document = existing === undefined || existing === tenantId ? { ...filter, tenantId } : { $and: [{ tenantId }, filter] };
  if (!isFilterOf<T>(combined)) throw new TenantScopeError('Filtro inválido.');
  return combined;
};

const assertUpdateKeepsTenant = (update: Document | readonly Document[], tenantId: string): void => {
  const operators: readonly Document[] = Array.isArray(update) ? update : [update];
  for (const operator of operators) {
    for (const key of ['$unset', '$inc', '$rename']) {
      const body = operator[key];
      if (typeof body === 'object' && body !== null && 'tenantId' in body) throw new TenantScopeError('Una actualización no puede tocar tenantId.');
    }
    // `$set`/`$setOnInsert` solo pueden repetir el tenantId del alcance (los upserts lo escriben con el documento).
    for (const key of ['$set', '$setOnInsert']) {
      const body = operator[key];
      if (typeof body === 'object' && body !== null && 'tenantId' in body && body['tenantId'] !== tenantId) {
        throw new TenantScopeError('Una actualización no puede cambiar el tenantId.');
      }
    }
  }
};

export interface TenantScopedCollection<T extends Document> {
  find(filter: Filter<T>, options?: FindOptions): FindCursor<WithId<T>>;
  findOne(filter: Filter<T>, options?: FindOptions): Promise<WithId<T> | null>;
  countDocuments(filter?: Filter<T>, options?: CountDocumentsOptions): Promise<number>;
  insertOne(doc: OptionalUnlessRequiredId<T>, options?: InsertOneOptions): Promise<InsertOneResult<T>>;
  updateOne(filter: Filter<T>, update: UpdateFilter<T> | Document[], options?: UpdateOptions): Promise<UpdateResult<T>>;
  updateMany(filter: Filter<T>, update: UpdateFilter<T> | Document[], options?: UpdateOptions): Promise<UpdateResult<T>>;
  replaceOne(filter: Filter<T>, replacement: WithoutId<T>, options?: ReplaceOptions): Promise<UpdateResult<T>>;
  findOneAndUpdate(filter: Filter<T>, update: UpdateFilter<T>, options: FindOneAndUpdateOptions & { includeResultMetadata?: false }): Promise<WithId<T> | null>;
  findOneAndDelete(filter: Filter<T>, options?: FindOneAndDeleteOptions & { includeResultMetadata?: false }): Promise<WithId<T> | null>;
  deleteOne(filter: Filter<T>, options?: DeleteOptions): Promise<DeleteResult>;
  deleteMany(filter: Filter<T>, options?: DeleteOptions): Promise<DeleteResult>;
  aggregate<R extends Document = Document>(pipeline: readonly Document[], options?: AggregateOptions): AggregationCursor<R>;
}

export interface TenantCollection<T extends Document> {
  readonly name: string;
  forTenant(tenantId: string): TenantScopedCollection<T>;
  /** Índices: operación de arranque sobre la colección, sin datos. Todo índice de negocio empieza por `tenantId`. */
  ensureIndex(keys: Record<string, 1 | -1>, options?: { unique?: boolean; expireAfterSeconds?: number; partialFilterExpression?: Document; name?: string; sparse?: boolean }): Promise<void>;
  /**
   * Lectura o mantenimiento que cruza negocios por diseño (resolver el negocio desde un host, un webhook o un trabajo).
   * Exige un motivo escrito y devuelve una vista acotada a lo que declara; cada uso queda listado en
   * `docs/backend/decisiones.md`. No expone escrituras.
   */
  crossTenantRead(reason: string): CrossTenantReader<T>;
}

export interface CrossTenantReader<T extends Document> {
  findOne(filter: Filter<T>, options?: FindOptions): Promise<WithId<T> | null>;
  find(filter: Filter<T>, options?: FindOptions): FindCursor<WithId<T>>;
  countDocuments(filter?: Filter<T>, options?: CountDocumentsOptions): Promise<number>;
}

/**
 * Colección de negocio. `T` es el documento; todo documento de negocio lleva `tenantId` (la inserción lo fija).
 */
export const tenantCollection = <T extends Document>(db: Db, name: string): TenantCollection<T> => {
  if ((GLOBAL_COLLECTIONS as readonly string[]).includes(name)) {
    throw new TenantScopeError(`«${name}» es una colección global: no se acota por tenant.`);
  }
  const collection = db.collection<T>(name);

  return {
    name,

    ensureIndex: async (keys, options) => {
      await collection.createIndex(keys, options);
    },

    crossTenantRead: (reason) => {
      if (reason.trim().length === 0) throw new TenantScopeError('Una lectura entre negocios exige un motivo.');
      return {
        findOne: (filter, options) => collection.findOne(filter, options),
        find: (filter, options) => collection.find(filter, options),
        countDocuments: (filter, options) => collection.countDocuments(filter ?? {}, options),
      };
    },

    forTenant: (tenantId) => {
      assertTenantId(tenantId);
      const scope = (filter: Filter<T>): Filter<T> => scopedFilter<T>(tenantId, filter);
      const withTenant = (doc: OptionalUnlessRequiredId<T>): OptionalUnlessRequiredId<T> => {
        const scoped: Document = { ...doc, tenantId };
        if (!isInsertOf<T>(scoped)) throw new TenantScopeError('Documento inválido.');
        return scoped;
      };
      const checked = (update: UpdateFilter<T> | Document[]): UpdateFilter<T> | Document[] => {
        assertUpdateKeepsTenant(update, tenantId);
        if (!isUpdateOf<T>(update)) throw new TenantScopeError('Actualización inválida.');
        return update;
      };

      return {
        find: (filter, options) => collection.find(scope(filter), options),
        findOne: (filter, options) => collection.findOne(scope(filter), options),
        countDocuments: (filter, options) => collection.countDocuments(scope(filter ?? {}), options),
        insertOne: (doc, options) => collection.insertOne(withTenant(doc), options),
        updateOne: (filter, update, options) => collection.updateOne(scope(filter), checked(update), options),
        updateMany: (filter, update, options) => collection.updateMany(scope(filter), checked(update), options),
        replaceOne: (filter, replacement, options) => collection.replaceOne(scope(filter), { ...replacement, tenantId }, options),
        findOneAndUpdate: (filter, update, options) => collection.findOneAndUpdate(scope(filter), checked(update), options),
        findOneAndDelete: (filter, options) => collection.findOneAndDelete(scope(filter), options ?? {}),
        deleteOne: (filter, options) => collection.deleteOne(scope(filter), options),
        deleteMany: (filter, options) => collection.deleteMany(scope(filter), options),
        aggregate: (pipeline, options) => {
          for (const stage of pipeline) {
            for (const forbidden of FORBIDDEN_STAGES) {
              if (forbidden in stage) throw new TenantScopeError(`La etapa ${forbidden} no se admite en una agregación acotada.`);
            }
          }
          return collection.aggregate([{ $match: { tenantId } }, ...pipeline], options);
        },
      };
    },
  };
};
