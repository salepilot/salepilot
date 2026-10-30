import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { contactKeys } from './queryKeys';
import { mapContactDtoToViewModel, type ContactViewModel } from './mappers';
import { EMPTY_CONTACT_ERROR, MAX_TAGS } from './contacts.constants';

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

export interface BulkTagInput {
  /** Contactos seleccionados con sus etiquetas actuales (las de la lista). */
  contacts: Pick<ContactViewModel, 'id' | 'tags'>[];
  tag: string;
  action: 'add' | 'remove';
}

export interface BulkTagResult {
  updated: number;
  failed: number;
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

/**
 * Aplica o quita una etiqueta a varios contactos.
 * El contrato actual solo expone PATCH por contacto, así que se resuelve en paralelo y se
 * informa de los fallos parciales. Si el contrato incorpora un endpoint masivo, basta con
 * sustituir la función por una sola llamada.
 */
export const useBulkTagContacts = () => {
  const queryClient = useQueryClient();
  return useMutation<BulkTagResult, Error, BulkTagInput>({
    mutationFn: async ({ contacts, tag, action }) => {
      const nextTags = (tags: string[]): string[] => {
        if (action === 'remove') return tags.filter((current) => current !== tag);
        if (tags.includes(tag) || tags.length >= MAX_TAGS) return tags;
        return [...tags, tag];
      };

      const results = await Promise.allSettled(
        contacts.map((contact) =>
          apiClient.PATCH('/contacts/{id}', {
            params: { path: { id: contact.id } },
            body: { tags: nextTags(contact.tags) },
          }),
        ),
      );

      const failed = results.filter((result) => result.status === 'rejected').length;
      return { updated: results.length - failed, failed };
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: contactKeys.all });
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
