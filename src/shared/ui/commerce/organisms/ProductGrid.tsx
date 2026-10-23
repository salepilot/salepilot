import React from 'react';
import { ProductSummary } from '../../../commerce/types';
import { ProductCard } from './ProductCard';

interface ProductGridProps {
  products: ProductSummary[];
}

export const ProductGrid: React.FC<ProductGridProps> = ({ products }) => {
  return (
    <div className="grid grid-cols-2 gap-4">
      {products.map(product => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
};
