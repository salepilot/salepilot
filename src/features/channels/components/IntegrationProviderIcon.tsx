import React from 'react';
import { Icon, type IconName } from '@/shared/ui';
import type { IntegrationViewModel } from '../api/mappers';
import { PROVIDER_GROUP, type IntegrationGroup } from '../channels.constants';

interface IntegrationProviderIconProps {
  provider: IntegrationViewModel['provider'];
  size?: number;
}

export const INTEGRATION_GROUP_ICONS: Record<IntegrationGroup, IconName> = {
  store: 'ShoppingBag',
  shipping: 'Truck',
  invoicing: 'FileText',
  catalog: 'LayoutGrid',
  custom: 'Database',
};

/** Icono del proveedor de la integración (el color lo da quien lo envuelve). */
export const IntegrationProviderIcon: React.FC<IntegrationProviderIconProps> = ({ provider, size = 20 }) => {
  return <Icon name={INTEGRATION_GROUP_ICONS[PROVIDER_GROUP[provider]]} size={size} />;
};
