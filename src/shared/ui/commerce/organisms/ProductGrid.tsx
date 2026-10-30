import React from 'react';
import { ProductSummary } from '../../../commerce/types';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: ProductSummary[];
  priorityCount?: number;
}

/**
 * Rejilla de productos mobile first:
 * 1 columna (<640) → 2 (sm) → 3 (md) → 4 (lg) → 5 (2xl).
 */
export const PRODUCT_GRID_CLASSES =
  'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 md:gap-6 lg:grid-cols-4 2xl:grid-cols-5';

export const ProductGrid: React.FC<ProductGridProps> = ({ products, priorityCount = 0 }) => {
  return (
    <div className={PRODUCT_GRID_CLASSES} data-testid="product-grid">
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
