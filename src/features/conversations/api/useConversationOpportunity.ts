import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { useFeature } from '@/shared/entitlements';
import {
  EMPTY_CONVERSATION_OPPORTUNITY_ERROR,
  PIPELINE_FEATURE,
  conversationOpportunityKey,
  conversationOpportunityListKey,
  type OpportunityDto,
} from './opportunity.constants';

/**
 * Oportunidad de la conversación (1:1 con `conversationId`). Se consulta solo con la función
 * `crm.pipeline` del plan; sin ella no se pide ni se muestra. El front refleja lo que entrega el servidor.
 */
export const useConversationOpportunity = (conversationId: string | undefined) => {
  const enabled = useFeature(PIPELINE_FEATURE).allowed && Boolean(conversationId);

  return useQuery<OpportunityDto | null, Error>({
    queryKey: conversationOpportunityKey(conversationId ?? ''),
    queryFn: async () => {
      if (!conversationId) return null;
      const { data } = await apiClient.GET('/crm/opportunities', {
        params: { query: { conversationId, limit: 1 } },
      });
      if (!data) throw new Error(EMPTY_CONVERSATION_OPPORTUNITY_ERROR);
      return data.items[0] ?? null;
    },
    enabled,
    staleTime: 30_000,
  });
};

/**
 * Oportunidades de toda la bandeja, indexadas por `conversationId`, para enriquecer cada fila del
 * listado de chats (la ficha sigue leyendo su propia oportunidad con `useConversationOpportunity`).
 * El servidor entrega las oportunidades; el front solo las une por conversación para mostrarlas.
 */
export const useOpportunitiesByConversation = () => {
  const enabled = useFeature(PIPELINE_FEATURE).allowed;

  return useQuery<Map<string, OpportunityDto>, Error>({
    queryKey: conversationOpportunityListKey(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/crm/opportunities', { params: { query: { limit: 200 } } });
      if (!data) throw new Error(EMPTY_CONVERSATION_OPPORTUNITY_ERROR);
      const map = new Map<string, OpportunityDto>();
      for (const item of data.items) map.set(item.conversationId, item);
      return map;
    },
    enabled,
    staleTime: 30_000,
  });
};
