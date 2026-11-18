import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { analytics } from '@/shared/analytics';
import { BUSINESS_SECTOR_QUERY_KEY, SECTOR_EVENTS } from '@/shared/sectors';
import { onboardingKeys } from './queryKeys';
import { mapOnboardingProgressDtoToViewModel, type OnboardingProgressViewModel } from './mappers';
import { EMPTY_ONBOARDING_ERROR, ONBOARDING_EVENTS } from './onboarding.constants';
import type { OnboardingProfileBody } from '../model/profile';
import { parseOnboardingStatus, type OnboardingStatus } from '../model/status';

export const useOnboarding = (options: { enabled?: boolean } = {}) =>
  useQuery<OnboardingProgressViewModel, Error>({
    queryKey: onboardingKeys.progress(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/onboarding/progress');
      if (!data) throw new Error(EMPTY_ONBOARDING_ERROR);
      return mapOnboardingProgressDtoToViewModel(data);
    },
    staleTime: 60_000,
    enabled: options.enabled ?? true,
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

/** Guarda las respuestas de bienvenida (204 sin cuerpo). */
export const useSaveOnboardingProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: OnboardingProfileBody) => {
      await apiClient.PUT('/onboarding/profile', { body });
      return true;
    },
    // El sector guardado alimenta las sugerencias del bot y de la tienda.
    onSuccess: (_saved, body) => {
      if (body.sector) analytics.track(SECTOR_EVENTS.selected, { sector: body.sector });
      return queryClient.invalidateQueries({ queryKey: BUSINESS_SECTOR_QUERY_KEY });
    },
  });
};

/** Estado del onboarding de la sesión (GET /auth/me → onboarding.status). null si el servidor no lo entrega. */
export const useOnboardingStatus = () =>
  useQuery<OnboardingStatus | null, Error>({
    queryKey: onboardingKeys.status(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/auth/me');
      return parseOnboardingStatus(data?.onboarding?.status);
    },
    staleTime: 0,
    retry: false,
  });
