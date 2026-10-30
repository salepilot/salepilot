import React from 'react';
import { Icon } from '@/shared/ui';
import type { IntegrationViewModel } from '../api/mappers';

interface IntegrationProviderIconProps {
  provider: IntegrationViewModel['provider'];
  size?: number;
}

/** Icono del proveedor de la integración (el color lo da quien lo envuelve). */
export const IntegrationProviderIcon: React.FC<IntegrationProviderIconProps> = ({ provider, size = 20 }) => {
  if (provider === 'custom_webhook') return <Icon name="Database" size={size} />;
  return <Icon name="ShoppingBag" size={size} />;
};
