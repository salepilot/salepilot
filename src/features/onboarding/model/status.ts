import { z } from 'zod';

/** Estado del onboarding que entrega GET /auth/me (contrato 0.2, D16). */
const onboardingStatusSchema = z.enum(['not_started', 'in_progress', 'completed']);

export type OnboardingStatus = z.infer<typeof onboardingStatusSchema>;

/** Valida solo el campo que se usa; una respuesta inesperada devuelve null y la pantalla no decide nada con ella. */
export const parseOnboardingStatus = (value: unknown): OnboardingStatus | null => {
  const parsed = onboardingStatusSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};
