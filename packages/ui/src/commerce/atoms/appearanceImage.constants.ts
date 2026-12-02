import type { StoreAppearanceImage } from '../../storefront-theme/appearance.constants';

const PERCENT = 100;

/** Valor de `object-position` calculado desde el punto focal elegido por el negocio (0 a 1 en cada eje). */
export const focalObjectPosition = ({ focalX, focalY }: Pick<StoreAppearanceImage, 'focalX' | 'focalY'>): string =>
  `${Math.round(focalX * PERCENT)}% ${Math.round(focalY * PERCENT)}%`;

/**
 * Filete decorativo con el color de acento del negocio. Solo se pinta cuando el negocio eligió un acento
 * (validado con contraste AA): sin acento no existe, así que el aspecto por defecto no cambia.
 */
export const ACCENT_RULE_CLASS = 'block h-1 w-12 rounded-full bg-[var(--store-accent)]';
