/* eslint-disable i18next/no-literal-string */
import React from 'react';
import { Icon } from '../atoms/Icon';
import type { IconName, IconVariant } from '../atoms/Icon';

export type SubscriptionChipStatus = 'trialing' | 'trial_expired' | 'active' | 'past_due' | 'canceled' | 'free';

export interface SubscriptionStatusChipProps {
  status: SubscriptionChipStatus;
  /** Días que quedan de la prueba; solo se usa con `trialing`. */
  daysRemaining?: number;
  /** Texto accesible completo del estado (se lee en lectores de pantalla). */
  label: string;
  /** `collapsed`: menú comprimido (18 px). `expanded`: menú desplegado (20 px). */
  size?: 'collapsed' | 'expanded';
  className?: string;
}

/** Icono de estado (menú lateral comprimido): el icono y su color comunican el estado; el texto va para lectores de pantalla. */
export const SubscriptionStatusChip: React.FC<SubscriptionStatusChipProps> = ({
  status,
  daysRemaining = 0,
  label,
  size = 'collapsed',
  className = '',
}) => {
  const isLastDay = status === 'trialing' && daysRemaining <= 1;

  let variant: IconVariant;
  let iconName: IconName;

  switch (status) {
    case 'trialing':
      variant = daysRemaining <= 3 ? 'warning' : 'info';
      iconName = isLastDay ? 'Hourglass' : 'Clock';
      break;
    case 'trial_expired':
      variant = 'danger';
      iconName = 'Clock';
      break;
    case 'active':
      variant = 'success';
      iconName = 'CheckCircle2';
      break;
    case 'past_due':
      variant = 'warning';
      iconName = 'AlertTriangle';
      break;
    case 'canceled':
      variant = 'danger';
      iconName = 'XCircle';
      break;
    case 'free':
      variant = 'muted';
      iconName = 'Sparkles';
      break;
  }

  return (
    <span className={`flex items-center justify-center ${className}`}>
      <Icon 
        name={iconName} 
        size={size === 'collapsed' ? 18 : 'md'} 
        variant={variant} 
        aria-hidden="true" 
        className="shrink-0" 
      />
      <span className="sr-only">{label}</span>
    </span>
  );
};
