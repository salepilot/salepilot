import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { contactKeys, type ContactListFilters } from './queryKeys';
import { mapContactDtoToViewModel, type ContactViewModel } from './mappers';
import { CONTACTS_PAGE_SIZE, EMPTY_CONTACT_ERROR } from './contacts.constants';

export interface ContactsPage {
  items: ContactViewModel[];
  nextCursor: string | null;
}

export const useContactsList = (filters: ContactListFilters = {}) =>
  useInfiniteQuery<ContactsPage, Error, { pages: ContactsPage[]; pageParams: (string | null)[] }, ReturnType<typeof contactKeys.list>, string | null>({
    queryKey: contactKeys.list(filters),
    initialPageParam: null,
    queryFn: async ({ pageParam }) => {
      const { data } = await apiClient.GET('/contacts', {
        params: {
          query: {
            ...(filters.q ? { q: filters.q } : {}),
            ...(pageParam ? { cursor: pageParam } : {}),
            limit: CONTACTS_PAGE_SIZE,
          },
        },
      });
      if (!data) throw new Error(EMPTY_CONTACT_ERROR);
      return { items: data.items.map(mapContactDtoToViewModel), nextCursor: data.nextCursor };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 60_000,
    // Una búsqueda nueva no vuelve al esqueleto: se atenúa la lista vigente.
    placeholderData: keepPreviousData,
  });

export const useContact = (id: string | undefined) =>
  useQuery<ContactViewModel, Error>({
    queryKey: contactKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) throw new Error(EMPTY_CONTACT_ERROR);
      const { data } = await apiClient.GET('/contacts/{id}', { params: { path: { id } } });
      if (!data) throw new Error(EMPTY_CONTACT_ERROR);
      return mapContactDtoToViewModel(data);
    },
    enabled: Boolean(id),
    staleTime: 60_000,
  });
