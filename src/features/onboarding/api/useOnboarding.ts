import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { analytics } from '@/shared/analytics';
import { onboardingKeys } from './queryKeys';
import { mapOnboardingProgressDtoToViewModel, type OnboardingProgressViewModel } from './mappers';
import { EMPTY_ONBOARDING_ERROR, ONBOARDING_EVENTS } from './onboarding.constants';

export const useOnboarding = () =>
  useQuery<OnboardingProgressViewModel, Error>({
    queryKey: onboardingKeys.progress(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/onboarding/progress');
      if (!data) throw new Error(EMPTY_ONBOARDING_ERROR);
      return mapOnboardingProgressDtoToViewModel(data);
    },
    staleTime: 60_000,
  });

/** Marca o desmarca un paso en el servidor; el progreso que se muestra es el que el servidor devuelve. */
export const useUpdateOnboardingStep = () => {
  const queryClient = useQueryClient();

  return useMutation<OnboardingProgressViewModel | null, Error, { stepId: string; completed: boolean }>({
    mutationFn: async ({ stepId, completed }) => {
      await apiClient.PATCH('/onboarding/steps/{id}', { params: { path: { id: stepId } }, body: { completed } });
      analytics.track(ONBOARDING_EVENTS.stepCompleted, { stepId, completed });
      const { data } = await apiClient.GET('/onboarding/progress');
      return data ? mapOnboardingProgressDtoToViewModel(data) : null;
    },
    onSuccess: (progress) => {
      if (!progress) return;
      const previous = queryClient.getQueryData<OnboardingProgressViewModel>(onboardingKeys.progress());
      if (progress.isCompleted && !previous?.isCompleted) analytics.track(ONBOARDING_EVENTS.activationReached);
      queryClient.setQueryData(onboardingKeys.progress(), progress);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: onboardingKeys.progress() });
    },
  });
};
