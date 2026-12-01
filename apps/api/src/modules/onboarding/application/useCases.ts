import type { operations } from '@salepilot/contract';
import { notFound, validationFailed } from '../../../shared/errors.js';
import { buildSteps, isStepId, type OnboardingFacts, type OnboardingStep, type OnboardingStepId } from '../domain/steps.js';

type ProfileInput = NonNullable<operations['updateOnboardingProfile']['requestBody']>['content']['application/json'];
type ProfileView = operations['getOnboardingProfile']['responses'][200]['content']['application/json'];

export interface OnboardingRecord {
  profile: ProfileInput;
  steps: Partial<Record<OnboardingStepId, Date>>;
}

/** Un documento por negocio. */
export interface OnboardingStore {
  find(tenantId: string): Promise<OnboardingRecord | null>;
  /** Cambia solo los campos recibidos del perfil. */
  mergeProfile(tenantId: string, profile: ProfileInput, now: Date): Promise<void>;
  /** `at = null` desmarca el paso. */
  setStep(tenantId: string, stepId: OnboardingStepId, at: Date | null, now: Date): Promise<void>;
}

export interface OnboardingDeps {
  store: OnboardingStore;
  /** Lo que ya muestran los datos del negocio (lo arma `compose.ts` con los demás módulos). */
  facts: { read(tenantId: string): Promise<OnboardingFacts> };
  /** Estado que entrega `GET /auth/me`; solo avanza. */
  status: { advance(tenantId: string, to: 'in_progress' | 'completed'): Promise<void> };
  clock: { now(): Date };
}

export const getProfile = async (deps: OnboardingDeps, tenantId: string): Promise<ProfileView> => {
  const profile = (await deps.store.find(tenantId))?.profile ?? {};
  return {
    ...(profile.sells !== undefined ? { sells: profile.sells } : {}),
    ...(profile.alreadySelling !== undefined ? { alreadySelling: profile.alreadySelling } : {}),
    ...(profile.sector !== undefined ? { sector: profile.sector } : {}),
  };
};

export const updateProfile = async (deps: OnboardingDeps, tenantId: string, input: ProfileInput): Promise<void> => {
  // Se copian los campos conocidos: el cuerpo nunca llega tal cual a la base.
  const profile: ProfileInput = {
    ...(input.sells !== undefined ? { sells: input.sells.trim() } : {}),
    ...(input.alreadySelling !== undefined ? { alreadySelling: input.alreadySelling } : {}),
    ...(input.sector !== undefined ? { sector: input.sector } : {}),
    ...(input.country !== undefined ? { country: input.country } : {}),
    ...(input.currency !== undefined ? { currency: input.currency } : {}),
  };
  if (Object.keys(profile).length === 0) {
    throw validationFailed([{ field: 'body', error: 'Envía al menos un dato del negocio.' }]);
  }
  await deps.store.mergeProfile(tenantId, profile, deps.clock.now());
  await deps.status.advance(tenantId, 'in_progress');
};

const stepsOf = async (deps: OnboardingDeps, tenantId: string): Promise<OnboardingStep[]> => {
  const [record, facts] = await Promise.all([deps.store.find(tenantId), deps.facts.read(tenantId)]);
  const steps = buildSteps(record?.steps ?? {}, facts);
  if (steps.every((step) => step.completed)) await deps.status.advance(tenantId, 'completed');
  return steps;
};

export const getProgress = async (deps: OnboardingDeps, tenantId: string): Promise<{ steps: OnboardingStep[] }> => ({
  steps: await stepsOf(deps, tenantId),
});

export const updateStep = async (deps: OnboardingDeps, tenantId: string, stepId: string, completed: boolean): Promise<OnboardingStep> => {
  if (!isStepId(stepId)) throw notFound();
  const now = deps.clock.now();
  await deps.store.setStep(tenantId, stepId, completed ? now : null, now);
  const step = (await stepsOf(deps, tenantId)).find((item) => item.id === stepId);
  if (!step) throw notFound();
  return step;
};
