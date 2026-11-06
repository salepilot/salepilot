import { useQuery } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { storeTenantKey } from '@/shared/commerce/hooks';
import { extensionKeys } from './queryKeys';

export type StoreExtensionSlot = components['schemas']['StoreExtensionSlot'];
export type PublicExtension = components['schemas']['StoreExtensionPublic'];

/** Extensiones que el propietario activó, para pintarlas en sus espacios. Si falla, la tienda sigue sin ellas. */
export const usePublicExtensions = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: extensionKeys.list(storeTenantKey()),
    queryFn: async (): Promise<PublicExtension[]> => {
      const { data } = await apiClient.GET('/store/extensions');
      return data?.items ?? [];
    },
    staleTime: 60_000,
    enabled: options?.enabled ?? true,
  });
