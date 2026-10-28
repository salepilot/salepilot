import { useQuery } from '@tanstack/react-query';
import { apiClient, type components } from '@/shared/api';
import { botKeys } from './queryKeys';
import { EMPTY_CHANNELS_ERROR } from './bot.constants';

type Channel = components['schemas']['Channel'];

export interface BotChannel {
  id: string;
  name: string;
  type: Channel['type'];
  status: Channel['status'];
}

/** Canales donde atiende el bot (solo lectura; se gestionan en la pantalla Canales). */
export const useBotChannels = () =>
  useQuery({
    queryKey: botKeys.channels(),
    queryFn: async (): Promise<BotChannel[]> => {
      const { data } = await apiClient.GET('/channels');
      if (!data) throw new Error(EMPTY_CHANNELS_ERROR);
      return data.items.map(({ id, name, type, status }) => ({ id, name, type, status }));
    },
  });
