import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { useBackNavigation } from '@/shared/navigation';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../atoms/IconButton';

export interface BackButtonProps {
  /**
   * Ruta padre a la que se vuelve cuando no hay historial interno (enlace directo, recarga o
   * pestaña nueva). Con historial, se vuelve a la pantalla anterior real.
   */
  fallback: string;
  /** Etiqueta accesible descriptiva; por defecto, el texto común «Volver». */
  label?: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  iconSize?: number;
}

/**
 * Control de retorno del Design System. Usa el patrón back-stack: vuelve a la pantalla anterior
 * conservando su estado y, si no existe, a la ruta padre indicada.
 */
export const BackButton: React.FC<BackButtonProps> = ({
  fallback,
  label,
  variant = 'outline',
  size = 'md',
  className = '',
  iconSize = 18,
}) => {
  const { t } = useTranslation();
  const { goBack } = useBackNavigation();
  const accessibleLabel = label ?? t('common.back');

  return (
    <IconButton
      variant={variant}
      size={size}
      className={className}
      aria-label={accessibleLabel}
      title={accessibleLabel}
      onClick={() => goBack(fallback)}
    >
      <Icon name="ArrowLeft" size={iconSize} />
    </IconButton>
  );
};
