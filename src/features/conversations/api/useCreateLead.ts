import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { conversationKeys } from './queryKeys';
import { CONTACTS_QUERY_ROOT, EMPTY_CONVERSATION_ERROR, type LeadChannel } from './conversations.constants';


export interface CreateLeadInput {
  name: string;
  phone: string;
  email?: string | undefined;
  channel: LeadChannel;
}

/**
 * Registra un contacto nuevo desde la bandeja (POST /contacts). Esta feature no importa de
 * Contactos, por eso llama al contrato directamente.
 */
export const useCreateLead = () => {
  const queryClient = useQueryClient();
  return useMutation<{ id: string; name: string; phone: string }, Error, CreateLeadInput>({
    mutationFn: async ({ name, phone, email, channel }) => {
      const { data } = await apiClient.POST('/contacts', { body: { fullName: name, phone, ...(email ? { email } : {}), channel } });
      if (!data) throw new Error(EMPTY_CONVERSATION_ERROR);
      return { id: data.id, name: data.fullName, phone: data.phone };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: conversationKeys.lists() });
      // El contacto nuevo debe aparecer al volver a Contactos (esta feature no importa de Contactos: raíz de la clave).
      void queryClient.invalidateQueries({ queryKey: CONTACTS_QUERY_ROOT });
    },
  });
};
