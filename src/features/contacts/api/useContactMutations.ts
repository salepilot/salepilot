import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { contactKeys } from './queryKeys';
import { mapContactDtoToViewModel, type ContactViewModel } from './mappers';
import { EMPTY_CONTACT_ERROR } from './contacts.constants';

export interface CreateContactInput {
  name: string;
  phone: string;
  email?: string | undefined;
  channel?: 'whatsapp' | 'instagram' | 'messenger' | 'webchat' | undefined;
}

/** Solo etiquetas y notas son editables (PATCH /contacts/{id}); `notes: null` borra la nota. */
export interface UpdateContactInput {
  id: string;
  tags?: string[] | undefined;
  notes?: string | null | undefined;
}

/** Crea un contacto en el servidor (POST /contacts). */
export const useCreateContact = () => {
  const queryClient = useQueryClient();
  return useMutation<ContactViewModel, Error, CreateContactInput>({
    mutationFn: async ({ name, phone, email, channel }) => {
      const { data } = await apiClient.POST('/contacts', {
        body: { fullName: name, phone, ...(email ? { email } : {}), ...(channel ? { channel } : {}) },
      });
      if (!data) throw new Error(EMPTY_CONTACT_ERROR);
      return mapContactDtoToViewModel(data);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
};

/** Edita etiquetas y notas (PATCH /contacts/{id}). */
export const useUpdateContact = () => {
  const queryClient = useQueryClient();
  return useMutation<ContactViewModel, Error, UpdateContactInput>({
    mutationFn: async ({ id, tags, notes }) => {
      const { data } = await apiClient.PATCH('/contacts/{id}', {
        params: { path: { id } },
        body: { ...(tags !== undefined ? { tags } : {}), ...(notes !== undefined ? { notes } : {}) },
      });
      if (!data) throw new Error(EMPTY_CONTACT_ERROR);
      return mapContactDtoToViewModel(data);
    },
    onSuccess: (contact) => {
      queryClient.setQueryData(contactKeys.detail(contact.id), contact);
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: contactKeys.detail(variables.id) });
      void queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
};

/** Suprime los datos personales del contacto (POST /contacts/{id}/erasure, Ley 1581 de 2012). */
export const useEraseContactData = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await apiClient.POST('/contacts/{id}/erasure', { params: { path: { id } } });
    },
    onSettled: (_data, _error, id) => {
      void queryClient.invalidateQueries({ queryKey: contactKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
};
