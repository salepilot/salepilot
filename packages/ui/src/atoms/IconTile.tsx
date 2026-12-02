import React from 'react';
import { Icon, type IconName } from './Icon';
import { ICON_TILE_BASE, ICON_TILE_SIZES, ICON_TILE_TONES } from './card.styles';

export interface IconTileProps {
  name: IconName;
  size?: keyof typeof ICON_TILE_SIZES;
  tone?: keyof typeof ICON_TILE_TONES;
  className?: string;
}

/** Icono decorativo sobre fondo suave. Nunca es interactivo ni lleva nombre: el texto vecino lo explica. */
export const IconTile: React.FC<IconTileProps> = ({ name, size = 'md', tone = 'primary', className = '' }) => (
  <span
    aria-hidden="true"
    className={`${ICON_TILE_BASE} ${ICON_TILE_SIZES[size].box} ${ICON_TILE_TONES[tone]} ${className}`}
  >
    <Icon name={name} size={ICON_TILE_SIZES[size].icon} />
  </span>
);
