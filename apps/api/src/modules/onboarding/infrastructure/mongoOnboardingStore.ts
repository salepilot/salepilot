import type { Collection, Db } from 'mongodb';
import type { OnboardingRecord, OnboardingStore } from '../application/useCases.js';

/** El `_id` es el `tenantId`: un documento por negocio, sin índices adicionales. */
interface OnboardingDoc {
  _id: string;
  tenantId: string;
  profile?: OnboardingRecord['profile'];
  steps?: OnboardingRecord['steps'];
  updatedAt: Date;
}

export const createMongoOnboardingStore = (db: Db): OnboardingStore => {
  const onboarding: Collection<OnboardingDoc> = db.collection('onboarding');
  return {
    find: async (tenantId) => {
      const doc = await onboarding.findOne({ _id: tenantId });
      return doc ? { profile: doc.profile ?? {}, steps: doc.steps ?? {} } : null;
    },
    mergeProfile: async (tenantId, profile, now) => {
      const fields = Object.fromEntries(Object.entries(profile).map(([key, value]) => [`profile.${key}`, value]));
      await onboarding.updateOne({ _id: tenantId }, { $set: { ...fields, tenantId, updatedAt: now } }, { upsert: true });
    },
    setStep: async (tenantId, stepId, at, now) => {
      await onboarding.updateOne(
        { _id: tenantId },
        at === null
          ? { $unset: { [`steps.${stepId}`]: '' }, $set: { tenantId, updatedAt: now } }
          : { $set: { [`steps.${stepId}`]: at, tenantId, updatedAt: now } },
        { upsert: true },
      );
    },
  };
};
