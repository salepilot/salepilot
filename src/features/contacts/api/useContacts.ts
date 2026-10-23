import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { contactKeys, type ContactListFilters } from './queryKeys';
import { mapContactDtoToViewModel, type ContactViewModel } from './mappers';

export interface ContactsPage {
  items: ContactViewModel[];
  nextCursor?: string | null | undefined;
}

export const useContactsList = (filters: ContactListFilters = {}) => {
  return useInfiniteQuery<ContactsPage, Error>({
    queryKey: contactKeys.list(filters),
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const response = await apiClient.GET('/contacts', {
        params: {
          query: {
            ...(filters.q ? { q: filters.q } : {}),
            ...(pageParam ? { cursor: pageParam as string } : {}),
            limit: 20,
          },
        },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cargar contactos');
      }

      return {
        items: response.data.items.map(mapContactDtoToViewModel),
        nextCursor: response.data.nextCursor ?? null,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor || undefined,
    staleTime: 60_000,
  });
};

export const useContact = (id: string | undefined) => {
  return useQuery<ContactViewModel | null, Error>({
    queryKey: contactKeys.detail(id || ''),
    queryFn: async () => {
      if (!id) return null;
      const response = await apiClient.GET('/contacts/{id}', {
        params: { path: { id } },
      });

      if (response.error || !response.data) {
        throw new Error('Error al cargar detalle del contacto');
      }

      return mapContactDtoToViewModel(response.data);
    },
    enabled: Boolean(id),
    staleTime: 60_000,
  });
};
