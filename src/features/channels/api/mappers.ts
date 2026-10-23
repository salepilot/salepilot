import type { Channel, Integration } from '@/shared/api';

export interface ChannelViewModel {
  id: string;
  type: 'whatsapp' | 'instagram' | 'messenger' | 'web_chat';
  name: string;
  status: 'active' | 'inactive';
  phoneNumber?: string | undefined;
  connectedAt?: Date | undefined;
  lastSyncAt?: Date | undefined;
}

export interface IntegrationViewModel {
  id: string;
  provider: 'shopify' | 'mercadolibre' | 'odoo' | 'hubspot';
  name: string;
  status: 'connected' | 'disconnected';
  connectedAt?: Date | undefined;
  config?: Record<string, unknown> | undefined;
}

export const mapChannelDtoToViewModel = (dto: Channel): ChannelViewModel => {
  const d = dto as any;
  const channelTypeMap: Record<string, ChannelViewModel['type']> = {
    whatsapp: 'whatsapp',
    instagram: 'instagram',
    messenger: 'messenger',
    webchat: 'web_chat',
  };

  return {
    id: dto.id,
    type: channelTypeMap[dto.type] || 'whatsapp',
    name: dto.name,
    status: dto.status === 'connected' ? 'active' : 'inactive',
    ...(dto.phoneNumber ? { phoneNumber: dto.phoneNumber } : {}),
    ...(d.connectedAt ? { connectedAt: new Date(d.connectedAt) } : {}),
    ...(dto.lastSyncAt ? { lastSyncAt: new Date(dto.lastSyncAt) } : {}),
  };
};

export const mapIntegrationDtoToViewModel = (dto: Integration): IntegrationViewModel => {
  const d = dto as any;
  return {
    id: dto.id,
    provider: (dto.provider as any) || 'shopify',
    name: dto.name,
    status: dto.status === 'connected' ? 'connected' : 'disconnected',
    ...(d.connectedAt ? { connectedAt: new Date(d.connectedAt) } : {}),
    ...(d.config ? { config: d.config } : {}),
  };
};
