import type { Channel, Integration } from '@/shared/api';

export interface ChannelViewModel {
  id: string;
  type: 'whatsapp' | 'instagram' | 'messenger' | 'web_chat';
  name: string;
  status: 'active' | 'inactive';
  connectionStatus: Channel['status'];
  phoneNumber?: string | undefined;
  lastSyncAt?: Date | undefined;
}

export interface IntegrationViewModel {
  id: string;
  provider: Integration['provider'];
  name: string;
  status: Integration['status'];
  lastSyncAt?: Date | undefined;
}

export const mapChannelDtoToViewModel = (dto: Channel): ChannelViewModel => {
  return {
    id: dto.id,
    type: dto.type === 'webchat' ? 'web_chat' : dto.type,
    name: dto.name,
    status: dto.status === 'connected' ? 'active' : 'inactive',
    connectionStatus: dto.status,
    ...(dto.phoneNumber ? { phoneNumber: dto.phoneNumber } : {}),
    ...(dto.lastSyncAt ? { lastSyncAt: new Date(dto.lastSyncAt) } : {}),
  };
};

export const mapIntegrationDtoToViewModel = (dto: Integration): IntegrationViewModel => {
  return {
    id: dto.id,
    provider: dto.provider,
    name: dto.name,
    status: dto.status,
    ...(dto.lastSyncAt ? { lastSyncAt: new Date(dto.lastSyncAt) } : {}),
  };
};
