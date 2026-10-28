import { useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import type { AiReplyPort, SimulationRequest } from '../model/simulationRequest';
import { EMPTY_SIMULATION_ERROR } from './bot.constants';

/** Implementación del puerto del simulador con IA sobre `POST /bot-config/simulate` (propuesta 0.2.0). */
export const useSimulateBotReply = (): AiReplyPort => {
  const mutation = useMutation({
    mutationFn: async (body: SimulationRequest) => {
      const { data } = await apiClient.POST('/bot-config/simulate', { body });
      if (!data) throw new Error(EMPTY_SIMULATION_ERROR);
      return data;
    },
  });
  const { mutateAsync } = mutation;
  return useMemo(() => ({ reply: mutateAsync }), [mutateAsync]);
};
