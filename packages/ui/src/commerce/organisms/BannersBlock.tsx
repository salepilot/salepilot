import React from 'react';
import type { StoreBanner } from '../../storefront-theme/appearance.constants';
import { RESPONSIVE_GRID } from '../../responsive.constants';
import { PromoBanner } from './PromoBanner';

interface BannersBlockProps {
  items: readonly StoreBanner[];
  className?: string;
}

const COLUMNS: Readonly<Record<number, string>> = {
  1: RESPONSIVE_GRID.storeBannersOne,
  2: RESPONSIVE_GRID.storeBannersTwo,
  3: RESPONSIVE_GRID.storeBannersThree,
};

/**
 * Banners promocionales de la tienda (de 1 a 3): uno ocupa todo el ancho; con más se reparten en columnas. Siempre
 * estáticos: sin rotación automática. Sin banners configurados no se muestra.
 */
export const BannersBlock: React.FC<BannersBlockProps> = ({ items, className = '' }) => {
  if (items.length === 0) return null;
  const compact = items.length > 1;
  return (
    <div className={`${COLUMNS[Math.min(items.length, 3)]} ${className}`} data-testid="banners-block">
      {items.map((banner, index) => (
        <PromoBanner key={`${index}-${banner.title ?? banner.image?.url ?? 'banner'}`} banner={banner} compact={compact} priority={index === 0} />
      ))}
    </div>
  );
};
