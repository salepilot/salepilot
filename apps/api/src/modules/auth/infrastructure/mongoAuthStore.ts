import { MongoServerError, type Collection, type Db } from 'mongodb';
import type { AuthStore, MembershipCheck } from '../application/ports.js';
import type { MembershipRecord, OnboardingStatus, RefreshTokenRecord, Role, UserRecord } from '../domain/types.js';

interface UserDoc {
  _id: string;
  email: string;
  fullName: string;
  passwordHash: string | null;
  avatarUrl: string | null;
  identities: Array<{ id: string; provider: 'google'; subject: string; linkedAt?: Date }>;
  createdAt: Date;
}

interface TenantDoc {
  _id: string;
  name: string;
  onboardingStatus: OnboardingStatus;
  /** Lo escribe el Control Plane al suspender; ausente o `null` = operativo. */
  suspension?: { at: Date } | null;
}

interface MembershipDoc {
  _id: string;
  tenantId: string;
  userId: string;
  role: Role;
  /** Lo escribe el módulo de equipo; los documentos anteriores no lo traen y cuentan como activos. */
  status?: 'active' | 'disabled';
  createdAt: Date;
}

interface RefreshTokenDoc {
  _id: string; // SHA-256 del token
  familyId: string;
  userId: string;
  tenantId: string;
  expiresAt: Date;
  createdAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

const DUPLICATE_KEY = 11000;

const COLLECTIONS = {
  users: 'users',
  tenants: 'tenants',
  memberships: 'memberships',
  refreshTokens: 'refresh_tokens',
} as const;

/**
 * Índices de la autenticación. `memberships` y `refresh_tokens` empiezan por `tenantId` o por la clave
 * de búsqueda real; `users` es identidad global (no pertenece a un negocio) y se busca por correo.
 */
export const ensureAuthIndexes = async (db: Db): Promise<void> => {
  await db.collection(COLLECTIONS.users).createIndex({ email: 1 }, { unique: true });
  // Una identidad del proveedor pertenece a una sola persona. Parcial: las cuentas sin identidades no entran.
  await db
    .collection(COLLECTIONS.users)
    .createIndex(
      { 'identities.provider': 1, 'identities.subject': 1 },
      { unique: true, partialFilterExpression: { 'identities.subject': { $exists: true } } },
    );
  await db.collection(COLLECTIONS.memberships).createIndex({ tenantId: 1, userId: 1 }, { unique: true });
  await db.collection(COLLECTIONS.memberships).createIndex({ userId: 1, createdAt: 1 });
  await db.collection(COLLECTIONS.refreshTokens).createIndex({ familyId: 1 });
  // Mongo borra el documento cuando vence; la retención del refresh token no depende de ningún trabajo.
  await db.collection(COLLECTIONS.refreshTokens).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
};

const toUser = (doc: UserDoc): UserRecord => ({
  id: doc._id,
  email: doc.email,
  fullName: doc.fullName,
  passwordHash: doc.passwordHash,
  avatarUrl: doc.avatarUrl,
  identities: doc.identities.map((identity) => ({ id: identity.id, provider: identity.provider, subject: identity.subject })),
});

/** Una lectura por petición autenticada, por el índice único `{ tenantId, userId }`. */
export const createMongoMembershipCheck = (db: Db): MembershipCheck => {
  const memberships: Collection<MembershipDoc> = db.collection(COLLECTIONS.memberships);
  return {
    currentRole: async (tenantId, userId) => {
      const doc = await memberships.findOne({ tenantId, userId }, { projection: { role: 1, status: 1 } });
      return doc && doc.status !== 'disabled' ? doc.role : null;
    },
    isImpersonationLive: async (impersonationId, now) => {
      const record = await db
        .collection<{ _id: string; endedAt: Date | null; expiresAt: Date; actor: { accountId: string } }>('cp_impersonations')
        .findOne({ _id: impersonationId, endedAt: null, expiresAt: { $gt: now } }, { projection: { actor: 1 } });
      if (!record) return false;
      // Si la cuenta que actúa se dio de baja, la suplantación termina con ella (no espera al tope de 15 minutos).
      const actor = await db.collection<{ _id: string; disabled?: boolean }>('cp_accounts').findOne({ _id: record.actor.accountId }, { projection: { disabled: 1 } });
      return actor !== null && actor.disabled !== true;
    },
    isTenantSuspended: async (tenantId) => {
      const doc = await db.collection<TenantDoc>(COLLECTIONS.tenants).findOne({ _id: tenantId }, { projection: { suspension: 1 } });
      return doc?.suspension != null;
    },
  };
};

export const createMongoAuthStore = (db: Db): AuthStore => {
  const users: Collection<UserDoc> = db.collection(COLLECTIONS.users);
  const tenants: Collection<TenantDoc> = db.collection(COLLECTIONS.tenants);
  const memberships: Collection<MembershipDoc> = db.collection(COLLECTIONS.memberships);
  const refreshTokens: Collection<RefreshTokenDoc> = db.collection(COLLECTIONS.refreshTokens);

  return {
    findUserByEmail: async (email) => {
      const doc = await users.findOne({ email });
      return doc ? toUser(doc) : null;
    },

    findUserById: async (id) => {
      const doc = await users.findOne({ _id: id });
      return doc ? toUser(doc) : null;
    },

    listMemberships: async (userId): Promise<MembershipRecord[]> => {
      // Una pertenencia deshabilitada (equipo) no abre sesión ni cuenta como negocio de la persona.
      const docs = await memberships
        .find({ userId, status: { $ne: 'disabled' } })
        .sort({ createdAt: 1 })
        .toArray();
      return docs.map((doc) => ({ tenantId: doc.tenantId, userId: doc.userId, role: doc.role }));
    },

    findTenants: async (ids) => {
      const docs = await tenants.find({ _id: { $in: [...ids] } }).toArray();
      return docs.map((doc) => ({ id: doc._id, name: doc.name, onboardingStatus: doc.onboardingStatus, suspended: doc.suspension != null }));
    },

    saveRefreshToken: async (record: RefreshTokenRecord) => {
      await refreshTokens.insertOne({
        _id: record.tokenHash,
        familyId: record.familyId,
        userId: record.userId,
        tenantId: record.tenantId,
        expiresAt: record.expiresAt,
        createdAt: new Date(),
        usedAt: null,
        revokedAt: null,
      });
    },

    consumeRefreshToken: async (tokenHash, now) => {
      // Atómico: dos peticiones con el mismo token no pueden consumirlo ambas.
      const doc = await refreshTokens.findOneAndUpdate(
        { _id: tokenHash, usedAt: null, revokedAt: null, expiresAt: { $gt: now } },
        { $set: { usedAt: now } },
        { returnDocument: 'before' },
      );
      return doc
        ? {
            tokenHash: doc._id,
            familyId: doc.familyId,
            userId: doc.userId,
            tenantId: doc.tenantId,
            expiresAt: doc.expiresAt,
          }
        : null;
    },

    findRefreshTokenFamily: async (tokenHash) => {
      const doc = await refreshTokens.findOne({ _id: tokenHash }, { projection: { familyId: 1 } });
      return doc ? doc.familyId : null;
    },

    peekRefreshToken: async (tokenHash, now) => {
      const doc = await refreshTokens.findOne(
        { _id: tokenHash, usedAt: null, revokedAt: null, expiresAt: { $gt: now } },
        { projection: { familyId: 1, userId: 1, tenantId: 1 } },
      );
      return doc ? { userId: doc.userId, tenantId: doc.tenantId, familyId: doc.familyId } : null;
    },

    isRefreshTokenRevoked: async (tokenHash) => (await refreshTokens.countDocuments({ _id: tokenHash, revokedAt: { $ne: null } }, { limit: 1 })) > 0,

    revokeFamily: async (familyId, now) => {
      await refreshTokens.updateMany({ familyId, revokedAt: null }, { $set: { revokedAt: now } });
    },

    revokeUserFamiliesExcept: async (userId, keepFamilyId, now) => {
      await refreshTokens.updateMany(
        keepFamilyId === null ? { userId, revokedAt: null } : { userId, revokedAt: null, familyId: { $ne: keepFamilyId } },
        { $set: { revokedAt: now } },
      );
    },

    updatePasswordHash: async (userId, passwordHash) => {
      await users.updateOne({ _id: userId }, { $set: { passwordHash } });
    },

    findUserByIdentity: async (provider, subject) => {
      const doc = await users.findOne({ identities: { $elemMatch: { provider, subject } } });
      return doc ? toUser(doc) : null;
    },

    addIdentity: async (userId, identity, now) => {
      try {
        // Solo si la persona aún no tiene una identidad del proveedor: una por proveedor.
        const result = await users.updateOne(
          { _id: userId, 'identities.provider': { $ne: identity.provider } },
          { $push: { identities: { ...identity, linkedAt: now } } },
        );
        return result.matchedCount === 1 ? 'added' : 'exists';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return 'taken';
        }
        throw error;
      }
    },

    removeIdentity: async (userId, identityId) => {
      const result = await users.updateOne({ _id: userId, 'identities.id': identityId }, { $pull: { identities: { id: identityId } } });
      return result.modifiedCount === 1;
    },
  };
};

/** Estado del onboarding que entrega `GET /auth/me`. Solo avanza: `completed` no vuelve atrás. */
export const createMongoOnboardingStatus = (db: Db): { advance(tenantId: string, to: 'in_progress' | 'completed'): Promise<void> } => ({
  advance: async (tenantId, to) => {
    const from: OnboardingStatus[] = to === 'completed' ? ['not_started', 'in_progress'] : ['not_started'];
    await db.collection<TenantDoc>(COLLECTIONS.tenants).updateOne({ _id: tenantId, onboardingStatus: { $in: from } }, { $set: { onboardingStatus: to } });
  },
});
