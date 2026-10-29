import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import {
  mapExportJobDto,
  mapImportJobDto,
  type ExportJobViewModel,
  type ImportJobViewModel,
  type TransferEntity,
} from './mappers';
import {
  EMPTY_TRANSFER_ERROR,
  EXPORT_ACTIVE_STATUSES,
  IMPORT_ACTIVE_STATUSES,
  AUTHORIZATION_FORM_FIELD,
  IMPORT_FORM_FIELD,
  TRANSFER_POLL_MS,
} from './dataTransfer.constants';
import { dataTransferKeys } from './queryKeys';

/** Crea el trabajo de exportación; el servidor genera el CSV y responde con su estado. */
export const useCreateExport = () => {
  const queryClient = useQueryClient();
  return useMutation<ExportJobViewModel, Error, { entity: TransferEntity; filters?: Record<string, string>; idempotencyKey: string }>({
    mutationFn: async ({ entity, filters, idempotencyKey }) => {
      const { data } = await apiClient.POST('/exports', {
        params: { header: { 'Idempotency-Key': idempotencyKey } },
        body: { entity, ...(filters ? { filters } : {}) },
      });
      if (!data) throw new Error(EMPTY_TRANSFER_ERROR);
      return mapExportJobDto(data);
    },
    onSuccess: (job) => {
      queryClient.setQueryData(dataTransferKeys.exportJob(job.id), job);
    },
  });
};

/** Una exportación concreta; se consulta cada pocos segundos mientras se genera. */
export const useExportJob = (id: string | null) =>
  useQuery<ExportJobViewModel, Error>({
    queryKey: dataTransferKeys.exportJob(id ?? ''),
    enabled: id !== null,
    queryFn: async () => {
      const { data } = await apiClient.GET('/exports/{id}', { params: { path: { id: id ?? '' } } });
      if (!data) throw new Error(EMPTY_TRANSFER_ERROR);
      return mapExportJobDto(data);
    },
    refetchInterval: (query) => (query.state.data && EXPORT_ACTIVE_STATUSES.includes(query.state.data.status) ? TRANSFER_POLL_MS : false),
  });

/** Una importación concreta; se consulta cada pocos segundos mientras valida o aplica. */
export const useImportJob = (id: string | null) =>
  useQuery<ImportJobViewModel, Error>({
    queryKey: dataTransferKeys.importJob(id ?? ''),
    enabled: id !== null,
    queryFn: async () => {
      const { data } = await apiClient.GET('/imports/{id}', { params: { path: { id: id ?? '' } } });
      if (!data) throw new Error(EMPTY_TRANSFER_ERROR);
      return mapImportJobDto(data);
    },
    refetchInterval: (query) => (query.state.data && IMPORT_ACTIVE_STATUSES.includes(query.state.data.status) ? TRANSFER_POLL_MS : false),
  });

/** Sube el CSV; el servidor lo valida en seco y no guarda nada hasta confirmar. */
export const useCreateImport = () => {
  const queryClient = useQueryClient();
  return useMutation<ImportJobViewModel, Error, { entity: TransferEntity; file: File; authorizationConfirmed?: boolean }>({
    mutationFn: async ({ entity, file, authorizationConfirmed }) => {
      const { data } = await apiClient.POST('/imports', {
        body: { entity, file: '' },
        // El navegador pone el Content-Type multipart con su límite.
        headers: { 'Content-Type': null },
        bodySerializer: () => {
          const form = new FormData();
          form.set(IMPORT_FORM_FIELD.entity, entity);
          form.set(IMPORT_FORM_FIELD.file, file);
          if (authorizationConfirmed !== undefined) form.set(AUTHORIZATION_FORM_FIELD, String(authorizationConfirmed));
          return form;
        },
      });
      if (!data) throw new Error(EMPTY_TRANSFER_ERROR);
      return mapImportJobDto(data);
    },
    onSuccess: (job) => {
      queryClient.setQueryData(dataTransferKeys.importJob(job.id), job);
    },
  });
};

export const useConfirmImport = () => {
  const queryClient = useQueryClient();
  return useMutation<ImportJobViewModel, Error, { id: string; idempotencyKey: string }>({
    mutationFn: async ({ id, idempotencyKey }) => {
      const { data } = await apiClient.POST('/imports/{id}/confirm', {
        params: { path: { id }, header: { 'Idempotency-Key': idempotencyKey } },
      });
      if (!data) throw new Error(EMPTY_TRANSFER_ERROR);
      return mapImportJobDto(data);
    },
    onSuccess: (job) => {
      queryClient.setQueryData(dataTransferKeys.importJob(job.id), job);
    },
  });
};
