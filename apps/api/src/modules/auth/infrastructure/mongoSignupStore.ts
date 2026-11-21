import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import { MongoServerError, type Collection, type Db } from 'mongodb';
import type { SignupSessionRecord, SignupStore } from '../application/signupPorts.js';

interface SignupSessionDoc {
  _id: string; // SHA-256 del valor de la cookie
  email: string;
  userId: string;
  tenantId: string;
  membershipId: string;
  identity?: { id: string; provider: 'google'; subject: string } | null;
  expiresAt: Date;
  createdAt: Date;
  claimedAt: Date | null;
  consumedAt: Date | null;
}

type IdDoc = { _id: string; [field: string]: unknown };

const COLLECTIONS = {
  sessions: 'signup_sessions',
  users: 'users',
  tenants: 'tenants',
  memberships: 'memberships',
  terms: 'terms_acceptances',
} as const;

const DUPLICATE_KEY = 11000;

export const ensureSignupIndexes = async (db: Db): Promise<void> => {
  // La sesión de alta no sirve después de vencer; Mongo la borra una hora más tarde.
  await globalCollection(db, COLLECTIONS.sessions).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
  await globalCollection(db, COLLECTIONS.terms).createIndex({ userId: 1, acceptedAt: -1 });
};

const toRecord = (doc: SignupSessionDoc): SignupSessionRecord => ({
  tokenHash: doc._id,
  email: doc.email,
  userId: doc.userId,
  tenantId: doc.tenantId,
  membershipId: doc.membershipId,
  identity: doc.identity ?? null,
  expiresAt: doc.expiresAt,
});

export const createMongoSignupStore = (db: Db): SignupStore => {
  const sessions: Collection<SignupSessionDoc> = globalCollection(db, COLLECTIONS.sessions);
  const users: Collection<IdDoc> = globalCollection(db, COLLECTIONS.users);
  const tenants: Collection<IdDoc> = globalCollection(db, COLLECTIONS.tenants);
  const memberships: Collection<IdDoc> = globalCollection(db, COLLECTIONS.memberships);
  const terms: Collection<IdDoc> = globalCollection(db, COLLECTIONS.terms);

  return {
    createSession: async (record, now) => {
      await sessions.insertOne({
        _id: record.tokenHash,
        email: record.email,
        userId: record.userId,
        tenantId: record.tenantId,
        membershipId: record.membershipId,
        identity: record.identity,
        expiresAt: record.expiresAt,
        createdAt: now,
        claimedAt: null,
        consumedAt: null,
      });
    },

    claimSession: async (tokenHash, now, staleBefore) => {
      const doc = await sessions.findOneAndUpdate(
        {
          _id: tokenHash,
          consumedAt: null,
          expiresAt: { $gt: now },
          $or: [{ claimedAt: null }, { claimedAt: { $lt: staleBefore } }],
        },
        { $set: { claimedAt: now } },
        { returnDocument: 'after' },
      );
      return doc ? toRecord(doc) : null;
    },

    releaseClaim: async (tokenHash) => {
      await sessions.updateOne({ _id: tokenHash }, { $set: { claimedAt: null } });
    },

    completeSession: async (tokenHash, now) => {
      await sessions.updateOne({ _id: tokenHash }, { $set: { consumedAt: now } });
    },

    createAccount: async (draft) => {
      // Cada documento se crea con `$setOnInsert` sobre un id fijado de antemano: repetir el alta tras un
      // fallo a medias completa lo que faltó sin duplicar nada. El índice único de correo protege a `users`.
      try {
        await users.updateOne(
          { _id: draft.userId },
          {
            $setOnInsert: {
              email: draft.email,
              fullName: draft.fullName,
              passwordHash: draft.passwordHash,
              avatarUrl: null,
              identities: draft.identity ? [{ ...draft.identity, linkedAt: draft.now }] : [],
              createdAt: draft.now,
            },
          },
          { upsert: true },
        );
      } catch (error) {
        if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
          return 'email_taken';
        }
        throw error;
      }
      if (draft.businessName !== null) {
        await tenants.updateOne(
          { _id: draft.tenantId },
          { $setOnInsert: { name: draft.businessName, onboardingStatus: 'not_started', createdAt: draft.now } },
          { upsert: true },
        );
      }
      await memberships.updateOne(
        { _id: draft.membershipId },
        {
          $setOnInsert: {
            tenantId: draft.tenantId,
            userId: draft.userId,
            role: draft.role,
            status: 'active',
            availability: 'available',
            createdAt: draft.now,
          },
        },
        { upsert: true },
      );
      await terms.updateOne(
        { _id: `${draft.userId}:${draft.termsVersion}` },
        { $setOnInsert: { userId: draft.userId, version: draft.termsVersion, acceptedAt: draft.now } },
        { upsert: true },
      );
      return 'created';
    },
  };
};
