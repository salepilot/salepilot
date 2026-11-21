import { MongoServerError, type Db } from 'mongodb';
import { globalCollection, tenantCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import { newId } from '../../../shared/ids.js';
import type { InvitationStore, MemberPatch, MemberStore } from '../application/ports.js';
import type {
  Availability,
  InvitableRole,
  InvitationRecord,
  InvitationStatus,
  MemberRecord,
  MemberStatus,
  TeamRole,
} from '../domain/types.js';

/**
 * `memberships`, `users`, `tenants` y `refresh_tokens` son colecciones del módulo de acceso: aquí solo se leen
 * y se tocan los campos del equipo (`status`, `availability`, `role`). Los documentos anteriores a B6 no traen
 * `status` ni `availability`: se leen como `active` y `available`.
 */
interface MembershipDoc {
  _id: string;
  tenantId: string;
  userId: string;
  role: TeamRole;
  status?: MemberStatus;
  availability?: Availability;
  createdAt: Date;
}

interface UserDoc {
  _id: string;
  email: string;
  fullName: string;
}

interface TenantDoc {
  _id: string;
  name: string;
}

interface RefreshTokenDoc {
  _id: string;
  userId: string;
  tenantId: string;
  revokedAt: Date | null;
}

interface InvitationDoc {
  _id: string;
  tenantId: string;
  email: string;
  role: InvitableRole;
  status: InvitationStatus;
  tokenHash: string;
  invitedByUserId: string;
  invitedByName: string;
  createdAt: Date;
  expiresAt: Date;
  lastSentAt: Date;
  acceptedByUserId: string | null;
  acceptedAt: Date | null;
  /** Mongo borra la invitación en esta fecha (TTL). */
  purgeAt: Date;
}

const COLLECTIONS = {
  memberships: 'memberships',
  users: 'users',
  tenants: 'tenants',
  refreshTokens: 'refresh_tokens',
  invitations: 'team_invitations',
} as const;

const DUPLICATE_KEY = 11000;
/** PROPUESTA (ajustable): una invitación vencida, revocada o aceptada se conserva 90 días como rastro. */
const PURGE_AFTER_MS = 90 * 86_400_000;
const LIST_LIMIT = 200;

export const ensureTeamIndexes = async (db: Db): Promise<void> => {
  const invitations = tenantCollection(db, COLLECTIONS.invitations);
  // Una sola invitación pendiente por correo y negocio.
  await invitations.ensureIndex(
    { tenantId: 1, email: 1 },
    { unique: true, partialFilterExpression: { status: 'pending' } },
  );
  await invitations.ensureIndex({ tenantId: 1, createdAt: -1 });
  await invitations.ensureIndex({ tenantId: 1, lastSentAt: -1 });
  // Excepción documentada: el tope global de correos al día cuenta los envíos de todos los negocios.
  await invitations.ensureIndex({ lastSentAt: -1 });
  // Excepciones a «todo índice empieza por tenantId», como `refresh_tokens`: el enlace es la credencial
  // y se busca sin conocer el negocio; el TTL exige un índice de un solo campo.
  await invitations.ensureIndex({ tokenHash: 1 }, { unique: true });
  await invitations.ensureIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 });
};

const purgeAtFor = (expiresAt: Date): Date => new Date(expiresAt.getTime() + PURGE_AFTER_MS);

const toMember = (membership: MembershipDoc, user: UserDoc): MemberRecord => ({
  id: membership.userId,
  fullName: user.fullName,
  email: user.email,
  role: membership.role,
  status: membership.status ?? 'active',
  availability: membership.availability ?? 'available',
  createdAt: membership.createdAt,
});

const toInvitation = (doc: InvitationDoc): InvitationRecord => ({
  id: doc._id,
  tenantId: doc.tenantId,
  email: doc.email,
  role: doc.role,
  status: doc.status,
  tokenHash: doc.tokenHash,
  invitedByUserId: doc.invitedByUserId,
  invitedByName: doc.invitedByName,
  createdAt: doc.createdAt,
  expiresAt: doc.expiresAt,
  lastSentAt: doc.lastSentAt,
  acceptedByUserId: doc.acceptedByUserId,
});

export const createMongoMemberStore = (db: Db): MemberStore => {
  const memberships = tenantCollection<MembershipDoc>(db, COLLECTIONS.memberships);
  const users = globalCollection<UserDoc>(db, COLLECTIONS.users);
  const tenants = globalCollection<TenantDoc>(db, COLLECTIONS.tenants);
  const refreshTokens = tenantCollection<RefreshTokenDoc>(db, COLLECTIONS.refreshTokens);

  const withUser = async (membership: MembershipDoc | null): Promise<MemberRecord | null> => {
    if (!membership) {
      return null;
    }
    const user = await users.findOne({ _id: membership.userId });
    return user ? toMember(membership, user) : null;
  };

  return {
    list: async (tenantId) => {
      const docs = await memberships.forTenant(tenantId).find({ tenantId }).sort({ createdAt: 1 }).toArray();
      const found = await users.find({ _id: { $in: docs.map((doc) => doc.userId) } }).toArray();
      const byId = new Map(found.map((user) => [user._id, user]));
      return docs.flatMap((doc) => {
        const user = byId.get(doc.userId);
        return user ? [toMember(doc, user)] : [];
      });
    },

    find: async (tenantId, userId) => withUser(await memberships.forTenant(tenantId).findOne({ tenantId, userId })),

    findByEmail: async (tenantId, email) => {
      const user = await users.findOne({ email });
      return user ? withUser(await memberships.forTenant(tenantId).findOne({ tenantId, userId: user._id })) : null;
    },

    countActive: (tenantId) => memberships.forTenant(tenantId).countDocuments({ tenantId, status: { $ne: 'disabled' } }),

    countActiveOwners: (tenantId) => memberships.forTenant(tenantId).countDocuments({ tenantId, role: 'owner', status: { $ne: 'disabled' } }),

    update: async (tenantId, userId, patch: MemberPatch) => {
      // Solo se copian las claves conocidas: el cuerpo de la petición nunca llega entero a Mongo.
      const set: Partial<Pick<MembershipDoc, 'role' | 'status' | 'availability'>> = {};
      if (patch.role !== undefined) {
        set.role = patch.role;
      }
      if (patch.status !== undefined) {
        set.status = patch.status;
      }
      if (patch.availability !== undefined) {
        set.availability = patch.availability;
      }
      await memberships.forTenant(tenantId).updateOne({ tenantId, userId }, { $set: set });
    },

    remove: async (tenantId, userId) => (await memberships.forTenant(tenantId).deleteOne({ tenantId, userId })).deletedCount === 1,

    restore: async (tenantId, member) => {
      await memberships.forTenant(tenantId).updateOne(
        { tenantId, userId: member.id },
        {
          $set: { role: member.role, status: member.status, availability: member.availability },
          $setOnInsert: { _id: newId('mem'), createdAt: member.createdAt },
        },
        { upsert: true },
      );
    },

    add: async ({ tenantId, userId, role, now }) => {
      try {
        await memberships.forTenant(tenantId).insertOne({
          _id: newId('mem'),
          tenantId,
          userId,
          role,
          status: 'active',
          availability: 'available',
          createdAt: now,
        });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return 'exists';
        }
        throw error;
      }
    },

    revokeSessions: async (tenantId, userId, now) => {
      await refreshTokens.forTenant(tenantId).updateMany({ tenantId, userId, revokedAt: null }, { $set: { revokedAt: now } });
    },

    tenantName: async (tenantId) => (await tenants.findOne({ _id: tenantId }))?.name ?? null,

    findUser: async (userId) => {
      const user = await users.findOne({ _id: userId });
      return user ? { email: user.email, fullName: user.fullName } : null;
    },
  };
};

export const createMongoInvitationStore = (db: Db): InvitationStore => {
  const invitations = tenantCollection<InvitationDoc>(db, COLLECTIONS.invitations);
  // El enlace de invitación es la credencial y se resuelve sin conocer el negocio: estas operaciones no se acotan por tenant.
  const byToken = globalCollection<InvitationDoc>(db, COLLECTIONS.invitations);

  return {
    list: async (tenantId) =>
      (await invitations.forTenant(tenantId).find({ tenantId }).sort({ createdAt: -1 }).limit(LIST_LIMIT).toArray()).map(toInvitation),

    find: async (tenantId, id) => {
      const doc = await invitations.forTenant(tenantId).findOne({ tenantId, _id: id });
      return doc ? toInvitation(doc) : null;
    },

    countLivePending: (tenantId, now) =>
      invitations.forTenant(tenantId).countDocuments({ tenantId, status: 'pending', expiresAt: { $gt: now } }),

    revokeExpiredFor: async (tenantId, email, now) => {
      await invitations.forTenant(tenantId).updateMany(
        { tenantId, email, status: 'pending', expiresAt: { $lte: now } },
        { $set: { status: 'revoked' } },
      );
    },

    insert: async (record) => {
      try {
        await invitations.forTenant(record.tenantId).insertOne({
          _id: record.id,
          tenantId: record.tenantId,
          email: record.email,
          role: record.role,
          status: record.status,
          tokenHash: record.tokenHash,
          invitedByUserId: record.invitedByUserId,
          invitedByName: record.invitedByName,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          lastSentAt: record.lastSentAt,
          acceptedByUserId: null,
          acceptedAt: null,
          purgeAt: purgeAtFor(record.expiresAt),
        });
        return 'created';
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return 'duplicate';
        }
        throw error;
      }
    },

    revoke: async (tenantId, id) =>
      (await invitations.forTenant(tenantId).updateOne({ tenantId, _id: id, status: 'pending' }, { $set: { status: 'revoked' } }))
        .modifiedCount === 1,

    renew: async (tenantId, id, input) => {
      const doc = await invitations.forTenant(tenantId).findOneAndUpdate(
        { tenantId, _id: id, status: 'pending' },
        {
          $set: {
            tokenHash: input.tokenHash,
            expiresAt: input.expiresAt,
            lastSentAt: input.lastSentAt,
            purgeAt: purgeAtFor(input.expiresAt),
          },
        },
        { returnDocument: 'after' },
      );
      return doc ? toInvitation(doc) : null;
    },

    findByTokenHash: async (tokenHash) => {
      const doc = await byToken.findOne({ tokenHash });
      return doc ? toInvitation(doc) : null;
    },

    claim: async (id, userId, now) => {
      const doc = await byToken.findOneAndUpdate(
        {
          _id: id,
          $or: [
            { status: 'pending', expiresAt: { $gt: now } },
            { status: 'accepted', acceptedByUserId: userId },
          ],
        },
        { $set: { status: 'accepted', acceptedByUserId: userId, acceptedAt: now } },
      );
      return doc !== null;
    },

    release: async (id, userId) => {
      await byToken.updateOne(
        { _id: id, status: 'accepted', acceptedByUserId: userId },
        { $set: { status: 'pending', acceptedByUserId: null, acceptedAt: null } },
      );
    },

    countSentSince: (tenantId, since) =>
      tenantId === null ? byToken.countDocuments({ lastSentAt: { $gte: since } }) : invitations.forTenant(tenantId).countDocuments({ lastSentAt: { $gte: since } }),
  };
};
