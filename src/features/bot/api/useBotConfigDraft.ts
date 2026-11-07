import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { botKeys } from './queryKeys';
import { mapBotConfigDtoToViewModel, type BotConfigViewModel } from './mappers';
import { buildBotConfigBody } from './useBotConfig';
import { EMPTY_CONFIG_ERROR } from './bot.constants';

export type BotConfigVersion = components['schemas']['BotConfigVersion'];

export interface BotDraftState {
  /** Revisión del borrador: se envía al guardar y al restaurar. */
  version: number;
  draft: BotConfigViewModel;
  /** Lo que lee el bot en vivo. */
  published: BotConfigViewModel;
  hasUnpublished: boolean;
}

const mapState = (dto: components['schemas']['BotConfigDraftState']): BotDraftState => ({
  version: dto.version,
  draft: mapBotConfigDtoToViewModel(dto.draft),
  published: mapBotConfigDtoToViewModel(dto.published),
  hasUnpublished: dto.hasUnpublished,
});

/** Borrador y configuración publicada del bot (patrón P11). */
export const useBotConfigDraft = () =>
  useQuery<BotDraftState, Error>({
    queryKey: botKeys.draft(),
    queryFn: async () => {
      const { data } = await apiClient.GET('/bot-config/draft');
      if (!data) throw new Error(EMPTY_CONFIG_ERROR);
      return mapState(data);
    },
  });

/** Cada mutación devuelve el estado completo: se escribe en caché y se invalida lo que lee el bot en vivo. */
const useDraftMutation = <TInput>(run: (input: TInput) => Promise<components['schemas']['BotConfigDraftState'] | undefined>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: TInput) => {
      const data = await run(input);
      if (!data) throw new Error(EMPTY_CONFIG_ERROR);
      return mapState(data);
    },
    onSuccess: (state) => {
      queryClient.setQueryData(botKeys.draft(), state);
      void queryClient.invalidateQueries({ queryKey: botKeys.versions() });
      void queryClient.invalidateQueries({ queryKey: botKeys.config() });
    },
  });
};

interface SaveBotDraftInput {
  version: number;
  config: Partial<BotConfigViewModel>;
}

/** Guarda solo el borrador: el bot en vivo no cambia. */
export const useSaveBotDraft = () =>
  useDraftMutation<SaveBotDraftInput>(
    async ({ version, config }) => (await apiClient.PATCH('/bot-config/draft', { body: { version, config: buildBotConfigBody(config) } })).data,
  );

/** Publica el borrador: desde ahí el bot en vivo lo usa. */
export const usePublishBotConfig = () =>
  useDraftMutation<void>(async () => (await apiClient.POST('/bot-config/publish')).data);

interface RestoreBotVersionInput {
  versionId: string;
  version: number;
}

/** Restaura una versión publicada como borrador; no publica. */
export const useRestoreBotVersion = () =>
  useDraftMutation<RestoreBotVersionInput>(
    async ({ versionId, version }) =>
      (await apiClient.POST('/bot-config/versions/{versionId}/restore', { params: { path: { versionId } }, body: { version } })).data,
  );

/** Historial de versiones publicadas; se pide al abrir el historial. */
export const useBotConfigVersions = (enabled: boolean) =>
  useQuery<BotConfigVersion[], Error>({
    queryKey: botKeys.versions(),
    enabled,
    queryFn: async () => {
      const { data } = await apiClient.GET('/bot-config/versions');
      if (!data) throw new Error(EMPTY_CONFIG_ERROR);
      return data.items;
    },
  });
