export const onboardingKeys = {
  all: ['onboarding'] as const,
  progress: () => [...onboardingKeys.all, 'progress'] as const,
  step: (id: string) => [...onboardingKeys.all, 'step', id] as const,
};
