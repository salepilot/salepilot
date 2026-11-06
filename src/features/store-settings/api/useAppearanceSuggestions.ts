import { useMutation } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { EMPTY_RESPONSE_ERROR } from './storeSettings.constants';

export type AppearanceStyle = components['schemas']['StoreAppearanceStyle'];
export type AppearanceSuggestion = components['schemas']['StoreAppearanceSuggestion'];

/** Pide propuestas de estilo (solo valores curados). No guarda nada: aplicar y guardar son decisiones de la persona. */
export const useAppearanceSuggestions = () =>
  useMutation<AppearanceSuggestion[], Error, string>({
    mutationFn: async (prompt) => {
      const { data } = await apiClient.POST('/store-settings/appearance/suggestions', { body: { prompt } });
      if (!data) throw new Error(EMPTY_RESPONSE_ERROR);
      return data.items;
    },
  });
