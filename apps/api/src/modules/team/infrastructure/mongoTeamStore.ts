import { MongoServerError, type Collection, type Db } from 'mongodb';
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
  resends?: number;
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
  const invitations = db.collection(COLLECTIONS.invitations);
  // Una sola invitación pendiente por correo y negocio.
  await invitations.createIndex(
    { tenantId: 1, email: 1 },
    { unique: true, partialFilterExpression: { status: 'pending' } },
  );
  await invitations.createIndex({ tenantId: 1, createdAt: -1 });
  await invitations.createIndex({ tenantId: 1, lastSentAt: -1 });
  // Excepción documentada: el tope global de correos al día cuenta los envíos de todos los negocios.
  await invitations.createIndex({ lastSentAt: -1 });
  // Excepciones a «todo índice empieza por tenantId», como `refresh_tokens`: el enlace es la credencial
  // y se busca sin conocer el negocio; el TTL exige un índice de un solo campo.
  await invitations.createIndex({ tokenHash: 1 }, { unique: true });
  await invitations.createIndex({ purgeAt: 1 }, { expireAfterSeconds: 0 });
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
  resends: doc.resends ?? 0,
  acceptedByUserId: doc.acceptedByUserId,
});

export const createMongoMemberStore = (db: Db): MemberStore => {
  const memberships: Collection<MembershipDoc> = db.collection(COLLECTIONS.memberships);
  const users: Collection<UserDoc> = db.collection(COLLECTIONS.users);
  const tenants: Collection<TenantDoc> = db.collection(COLLECTIONS.tenants);
  const refreshTokens: Collection<RefreshTokenDoc> = db.collection(COLLECTIONS.refreshTokens);

  const withUser = async (membership: MembershipDoc | null): Promise<MemberRecord | null> => {
    if (!membership) {
      return null;
    }
    const user = await users.findOne({ _id: membership.userId });
    return user ? toMember(membership, user) : null;
  };

  return {
    list: async (tenantId) => {
      const docs = await memberships.find({ tenantId }).sort({ createdAt: 1 }).toArray();
      const found = await users.find({ _id: { $in: docs.map((doc) => doc.userId) } }).toArray();
      const byId = new Map(found.map((user) => [user._id, user]));
      return docs.flatMap((doc) => {
        const user = byId.get(doc.userId);
        return user ? [toMember(doc, user)] : [];
      });
    },

    find: async (tenantId, userId) => withUser(await memberships.findOne({ tenantId, userId })),

    findByEmail: async (tenantId, email) => {
      const user = await users.findOne({ email });
      return user ? withUser(await memberships.findOne({ tenantId, userId: user._id })) : null;
    },

    countActive: (tenantId) => memberships.countDocuments({ tenantId, status: { $ne: 'disabled' } }),

    countActiveOwners: (tenantId) => memberships.countDocuments({ tenantId, role: 'owner', status: { $ne: 'disabled' } }),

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
      await memberships.updateOne({ tenantId, userId }, { $set: set });
    },

    remove: async (tenantId, userId) => (await memberships.deleteOne({ tenantId, userId })).deletedCount === 1,

    restore: async (tenantId, member) => {
      await memberships.updateOne(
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
        await memberships.insertOne({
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
      await refreshTokens.updateMany({ tenantId, userId, revokedAt: null }, { $set: { revokedAt: now } });
    },

    tenantName: async (tenantId) => (await tenants.findOne({ _id: tenantId }))?.name ?? null,

    findUser: async (userId) => {
      const user = await users.findOne({ _id: userId });
      return user ? { email: user.email, fullName: user.fullName } : null;
    },
  };
};

export const createMongoInvitationStore = (db: Db): InvitationStore => {
  const invitations: Collection<InvitationDoc> = db.collection(COLLECTIONS.invitations);

  return {
    list: async (tenantId) =>
      (await invitations.find({ tenantId }).sort({ createdAt: -1 }).limit(LIST_LIMIT).toArray()).map(toInvitation),

    find: async (tenantId, id) => {
      const doc = await invitations.findOne({ tenantId, _id: id });
      return doc ? toInvitation(doc) : null;
    },

    countLivePending: (tenantId, now) =>
      invitations.countDocuments({ tenantId, status: 'pending', expiresAt: { $gt: now } }),

    revokeExpiredFor: async (tenantId, email, now) => {
      await invitations.updateMany(
        { tenantId, email, status: 'pending', expiresAt: { $lte: now } },
        { $set: { status: 'revoked' } },
      );
    },

    insert: async (record) => {
      try {
        await invitations.insertOne({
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
      (await invitations.updateOne({ tenantId, _id: id, status: 'pending' }, { $set: { status: 'revoked' } }))
        .modifiedCount === 1,

    renew: async (tenantId, id, input) => {
      const doc = await invitations.findOneAndUpdate(
        { tenantId, _id: id, status: 'pending' },
        {
          $set: {
            tokenHash: input.tokenHash,
            expiresAt: input.expiresAt,
            lastSentAt: input.lastSentAt,
            purgeAt: purgeAtFor(input.expiresAt),
          },
          $inc: { resends: 1 },
        },
        { returnDocument: 'after' },
      );
      return doc ? toInvitation(doc) : null;
    },

    findByTokenHash: async (tokenHash) => {
      const doc = await invitations.findOne({ tokenHash });
      return doc ? toInvitation(doc) : null;
    },

    claim: async (id, userId, now) => {
      const doc = await invitations.findOneAndUpdate(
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
      await invitations.updateOne(
        { _id: id, status: 'accepted', acceptedByUserId: userId },
        { $set: { status: 'pending', acceptedByUserId: null, acceptedAt: null } },
      );
    },

    countSentSince: (tenantId, since) =>
      invitations.countDocuments(tenantId === null ? { lastSentAt: { $gte: since } } : { tenantId, lastSentAt: { $gte: since } }),
  };
};
