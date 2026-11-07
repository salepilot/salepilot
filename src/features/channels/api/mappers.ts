import type { Channel, Integration } from '@/shared/api';

export interface ChannelViewModel {
  id: string;
  type: Channel['type'];
  name: string;
  status: 'active' | 'inactive';
  connectionStatus: Channel['status'];
  phoneNumber?: string | undefined;
  accountLabel?: string | undefined;
  statusReason?: NonNullable<Channel['statusReason']> | undefined;
  lastSyncAt?: Date | undefined;
}

export interface IntegrationViewModel {
  id: string;
  provider: Integration['provider'];
  name: string;
  status: Integration['status'];
  lastErrorCode?: NonNullable<Integration['lastErrorCode']> | undefined;
  lastSyncAt?: Date | undefined;
  /** Productos publicados en un canal de catálogo; ausente para el resto de proveedores. */
  publishedProducts?: number | undefined;
  /** Dirección del servidor del negocio (solo webhook propio); el secreto de firma nunca llega al front. */
  endpointUrl?: string | undefined;
}

export const mapChannelDtoToViewModel = (dto: Channel): ChannelViewModel => {
  return {
    id: dto.id,
    type: dto.type,
    name: dto.name,
    status: dto.status === 'connected' ? 'active' : 'inactive',
    connectionStatus: dto.status,
    ...(dto.phoneNumber ? { phoneNumber: dto.phoneNumber } : {}),
    ...(dto.accountLabel ? { accountLabel: dto.accountLabel } : {}),
    ...(dto.statusReason ? { statusReason: dto.statusReason } : {}),
    ...(dto.lastSyncAt ? { lastSyncAt: new Date(dto.lastSyncAt) } : {}),
  };
};

export const mapIntegrationDtoToViewModel = (dto: Integration): IntegrationViewModel => {
  return {
    id: dto.id,
    provider: dto.provider,
    name: dto.name,
    status: dto.status,
    ...(dto.endpointUrl ? { endpointUrl: dto.endpointUrl } : {}),
    ...(typeof dto.publishedProducts === 'number' ? { publishedProducts: dto.publishedProducts } : {}),
    ...(dto.lastErrorCode ? { lastErrorCode: dto.lastErrorCode } : {}),
    ...(dto.lastSyncAt ? { lastSyncAt: new Date(dto.lastSyncAt) } : {}),
  };
};
