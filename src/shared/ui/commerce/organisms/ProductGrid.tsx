import React from 'react';
import { ProductSummary } from '../../../commerce/types';
import { RESPONSIVE_GRID } from '../../responsive.constants';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: ProductSummary[];
  priorityCount?: number;
  /** Clases de la rejilla; por defecto la receta `catalog`. */
  gridClassName?: string;
}

/**
 * Rejilla de productos de la tienda mobile first:
 * 2 columnas desde 360 px → 3 (sm/md) → 4 (lg) → 5 (2xl).
 */
export const PRODUCT_GRID_CLASSES = RESPONSIVE_GRID.storeCatalog;

export const ProductGrid: React.FC<ProductGridProps> = ({ products, priorityCount = 0, gridClassName = PRODUCT_GRID_CLASSES }) => {
  return (
    <div className={gridClassName} data-testid="product-grid">
      {products.map((product, index) => (
        <ProductCard 
          key={product.id} 
          product={product} 
          priority={index < priorityCount}
        />
      ))}
    </div>
  );
};
