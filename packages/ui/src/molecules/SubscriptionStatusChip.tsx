import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Hourglass, Sparkles, XCircle, type LucideIcon } from 'lucide-react';

export type SubscriptionChipStatus = 'trialing' | 'trial_expired' | 'active' | 'past_due' | 'canceled' | 'free';

export interface SubscriptionStatusChipProps {
  status: SubscriptionChipStatus;
  /** Días que quedan de la prueba; solo se usa con `trialing`. */
  daysRemaining?: number;
  /** Texto accesible completo del estado (se lee en lectores de pantalla). */
  label: string;
  /** `collapsed`: menú comprimido (17.6 px). `expanded`: menú desplegado (20 px). */
  size?: keyof typeof ICON_SIZE;
  className?: string;
}

const TONE = {
  success: 'text-[var(--color-success-text)]',
  warning: 'text-[var(--color-warning-text)]',
  danger: 'text-[var(--color-danger-text)]',
  info: 'text-[var(--color-info-text)]',
  neutral: 'text-[var(--color-text-muted)]',
} as const;

/** Mismos tamaños que los iconos del menú lateral comprimido y desplegado. */
const ICON_SIZE = {
  collapsed: 'h-[17.6px] w-[17.6px] shrink-0',
  expanded: 'h-5 w-5 shrink-0',
} as const;

/** Icono de estado (menú lateral comprimido): el icono y su color comunican el estado; el texto va para lectores de pantalla. */
export const SubscriptionStatusChip: React.FC<SubscriptionStatusChipProps> = ({
  status,
  daysRemaining = 0,
  label,
  size = 'collapsed',
  className = '',
}) => {
  const isLastDay = status === 'trialing' && daysRemaining <= 1;

  let tone: keyof typeof TONE;
  let Icon: LucideIcon;

  switch (status) {
    case 'trialing':
      tone = daysRemaining <= 3 ? 'warning' : 'info';
      Icon = isLastDay ? Hourglass : Clock;
      break;
    case 'trial_expired':
      tone = 'danger';
      Icon = Clock;
      break;
    case 'active':
      tone = 'success';
      Icon = CheckCircle2;
      break;
    case 'past_due':
      tone = 'warning';
      Icon = AlertTriangle;
      break;
    case 'canceled':
      tone = 'danger';
      Icon = XCircle;
      break;
    case 'free':
      tone = 'neutral';
      Icon = Sparkles;
      break;
  }

  return (
    <span className={`flex items-center justify-center ${TONE[tone]} ${className}`}>
      <Icon className={ICON_SIZE[size]} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
};
