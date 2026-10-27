import React from 'react';
import { ProductSummary } from '../../../commerce/types';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: ProductSummary[];
  priorityCount?: number;
}

export const ProductGrid: React.FC<ProductGridProps> = ({ products, priorityCount = 0 }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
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
