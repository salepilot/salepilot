import type { StoreAppearanceImage } from '@/shared/storefront-theme';

const PERCENT = 100;

/** Valor de `object-position` calculado desde el punto focal elegido por el negocio (0 a 1 en cada eje). */
export const focalObjectPosition = ({ focalX, focalY }: Pick<StoreAppearanceImage, 'focalX' | 'focalY'>): string =>
  `${Math.round(focalX * PERCENT)}% ${Math.round(focalY * PERCENT)}%`;
