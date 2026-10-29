import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { analytics } from '@/shared/analytics';
import type { StoreSettingsDto, StoreReadinessDto } from './types';

export class VersionConflictError extends Error {
  readonly serverData: StoreSettingsDto;
  readonly currentVersion: number;

  constructor(message: string, currentVersion: number, serverData: StoreSettingsDto) {
    super(message);
    this.name = 'VersionConflictError';
    this.currentVersion = currentVersion;
    this.serverData = serverData;
  }
}

export class PublishValidationError extends Error {
  readonly missingRequirements: Array<{ id: string; title: string; sectionKey: string }>;

  constructor(message: string, missingRequirements: Array<{ id: string; title: string; sectionKey: string }>) {
    super(message);
    this.name = 'PublishValidationError';
    this.missingRequirements = missingRequirements;
  }
}

export const storeSettingsKeys = {
  all: ['store-settings'] as const,
  settings: () => [...storeSettingsKeys.all, 'detail'] as const,
  readiness: () => [...storeSettingsKeys.all, 'readiness'] as const,
};

export function useStoreSettings() {
  return useQuery<StoreSettingsDto, Error>({
    queryKey: storeSettingsKeys.settings(),
    queryFn: async () => {
      const res = await fetch('/api/v1/store-settings');
      if (!res.ok) {
        throw new Error('Error al cargar la configuración de la tienda');
      }
      return res.json();
    },
    staleTime: 30_000,
  });
}

export function useStoreReadiness() {
  return useQuery<StoreReadinessDto, Error>({
    queryKey: storeSettingsKeys.readiness(),
    queryFn: async () => {
      const res = await fetch('/api/v1/store-settings/readiness');
      if (!res.ok) {
        throw new Error('Error al consultar el estado de preparación de la tienda');
      }
      return res.json();
    },
    staleTime: 10_000,
  });
}

export function useSaveStoreSection(section: string) {
  const queryClient = useQueryClient();

  return useMutation<
    { success: boolean; version: number; data: unknown },
    VersionConflictError | Error,
    { version: number; data: unknown }
  >({
    mutationFn: async ({ version, data }) => {
      const res = await fetch(`/api/v1/store-settings/${section}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version, data }),
      });

      if (res.status === 409) {
        const errJson = await res.json();
        throw new VersionConflictError(
          errJson.message || 'Conflicto de versión detectado',
          errJson.currentVersion,
          errJson.serverData
        );
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || 'Error al guardar la sección');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: storeSettingsKeys.all });
      analytics.track('store_settings_saved', { section });
    },
  });
}

export function usePublishStore() {
  const queryClient = useQueryClient();

  return useMutation<{ success: boolean; status: string; message: string }, PublishValidationError | Error, void>({
    mutationFn: async () => {
      const res = await fetch('/api/v1/store-settings/publish', {
        method: 'POST',
      });

      if (res.status === 422) {
        const errJson = await res.json();
        throw new PublishValidationError(
          errJson.message || 'No se puede publicar la tienda: requisitos pendientes',
          errJson.missingRequirements || []
        );
      }

      if (!res.ok) {
        throw new Error('Error al publicar la tienda');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: storeSettingsKeys.all });
      analytics.track('store_published');
    },
  });
}

export function useUnpublishStore() {
  const queryClient = useQueryClient();

  return useMutation<{ success: boolean; status: string; message: string }, Error, void>({
    mutationFn: async () => {
      const res = await fetch('/api/v1/store-settings/unpublish', {
        method: 'POST',
      });

      if (!res.ok) {
        throw new Error('Error al despublicar la tienda');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: storeSettingsKeys.all });
      analytics.track('store_unpublished');
    },
  });
}

export function useVerifyDomain() {
  const queryClient = useQueryClient();

  return useMutation<{ success: boolean; customDomainStatus: string }, Error, void>({
    mutationFn: async () => {
      const res = await fetch('/api/v1/store-settings/domain/verify', {
        method: 'POST',
      });

      if (!res.ok) {
        throw new Error('Error al verificar registros DNS del dominio');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: storeSettingsKeys.settings() });
    },
  });
}
