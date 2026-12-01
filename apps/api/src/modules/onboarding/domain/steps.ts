import type { components } from '@salepilot/contract';

export type OnboardingStep = components['schemas']['OnboardingStep'];

/** Lista de activación: única fuente de los pasos y sus nombres. */
export const ONBOARDING_STEPS = [
  { id: 'connect_channel', label: 'Conectar canal' },
  { id: 'sync_catalog', label: 'Sincronizar catálogo' },
  { id: 'configure_bot', label: 'Configurar bot' },
  { id: 'test_simulator', label: 'Probar simulador' },
  { id: 'invite_team', label: 'Invitar equipo' },
  { id: 'first_conversation', label: 'Primera conversación' },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]['id'];

export const isStepId = (value: string): value is OnboardingStepId => ONBOARDING_STEPS.some((step) => step.id === value);

/** Pasos que se deducen de los datos reales del negocio; los demás solo los marca la persona. */
export type OnboardingFacts = Partial<Record<OnboardingStepId, boolean>>;

/** Junta lo que la persona marcó con lo que el servidor ve en los datos: un paso deducido no se puede desmarcar. */
export const buildSteps = (marked: Readonly<Partial<Record<OnboardingStepId, Date>>>, facts: OnboardingFacts): OnboardingStep[] =>
  ONBOARDING_STEPS.map(({ id, label }) => {
    const at = marked[id];
    return { id, label, completed: at !== undefined || facts[id] === true, completedAt: at?.toISOString() ?? null };
  });
