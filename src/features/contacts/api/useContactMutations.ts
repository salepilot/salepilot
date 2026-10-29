import { useMutation, useQueryClient } from '@tanstack/react-query';
import { contactKeys } from './queryKeys';
import { type ContactViewModel } from './mappers';
import { createMoney } from '@/shared/api/money';

export interface CreateContactInput {
  name: string;
  phone: string;
  email?: string | undefined;
  city?: string | undefined;
  tags?: string[] | undefined;
}

export interface UpdateContactInput {
  id: string;
  name?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  city?: string | undefined;
  tags?: string[] | undefined;
  notes?: string | undefined;
}

export const useCreateContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateContactInput): Promise<ContactViewModel> => {
      const created: ContactViewModel = {
        id: `con_${Date.now()}`,
        name: input.name,
        phone: input.phone,
        email: input.email,
        city: input.city,
        tags: input.tags || [],
        channel: 'whatsapp',
        totalOrders: 0,
        totalSpent: createMoney(0, 'COP'),
        createdAt: new Date(),
      };
      return created;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
};

export const useUpdateContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: UpdateContactInput): Promise<ContactViewModel> => {
      const updated: ContactViewModel = {
        id: input.id,
        name: input.name || 'Contacto',
        phone: input.phone || '+57 300 000 0000',
        email: input.email,
        city: input.city,
        tags: input.tags || [],
        notes: input.notes,
        channel: 'whatsapp',
        totalOrders: 1,
        totalSpent: createMoney(150000, 'COP'),
        createdAt: new Date(),
      };
      return updated;
    },
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: contactKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
};

export const useDeleteContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      void id;
      return true;
    },
    onSettled: (_data, _error, id) => {
      queryClient.invalidateQueries({ queryKey: contactKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
};
