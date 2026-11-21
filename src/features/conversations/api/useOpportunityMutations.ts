import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import {
  EMPTY_CONVERSATION_OPPORTUNITY_ERROR,
  conversationOpportunityKey,
  conversationOpportunityListKey,
  type OpportunityDto,
} from './opportunity.constants';

interface MarkLostInput {
  id: string;
  conversationId: string;
}

/** Marca una oportunidad como perdida (PUT /crm/opportunities/{id}/status). `won` no se edita; lo valida el servidor. */
export const useMarkOpportunityLost = () => {
  const queryClient = useQueryClient();

  return useMutation<OpportunityDto, Error, MarkLostInput>({
    mutationFn: async ({ id }) => {
      const { data } = await apiClient.PUT('/crm/opportunities/{id}/status', {
        params: { path: { id } },
        body: { status: 'lost' },
      });
      if (!data) throw new Error(EMPTY_CONVERSATION_OPPORTUNITY_ERROR);
      return data;
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: conversationOpportunityKey(variables.conversationId) });
      void queryClient.invalidateQueries({ queryKey: conversationOpportunityListKey() });
    },
  });
};
