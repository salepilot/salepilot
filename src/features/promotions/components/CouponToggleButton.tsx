import React from 'react';
import { Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { Coupon } from '../api/promotions.constants';

interface CouponToggleButtonProps {
  coupon: Pick<Coupon, 'code' | 'status'>;
  isPending: boolean;
  onToggle: () => void;
}

/** Pausar o activar desde la lista: acción repetida, solo icono (44×44) y reversible, sin confirmación. */
export const CouponToggleButton: React.FC<CouponToggleButtonProps> = ({ coupon, isPending, onToggle }) => {
  const { t } = useTranslation();
  // Vencido y agotado los calcula el servidor: se corrigen cambiando fecha o tope en la ficha.
  if (coupon.status !== 'active' && coupon.status !== 'paused') return null;
  const isActive = coupon.status === 'active';
  const label = t(isActive ? 'promotions.action.pause' : 'promotions.action.activate', { code: coupon.code });
  return (
    <IconButton variant="outline" aria-label={label} title={label} isLoading={isPending} onClick={onToggle}>
      <Icon name={isActive ? 'Pause' : 'Play'} size={16} />
    </IconButton>
  );
};
