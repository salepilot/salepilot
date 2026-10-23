import React from 'react';
import { ProductSummary } from '../../../commerce/types';
import { ProductCard } from './ProductCard';

interface ProductListProps {
  products: ProductSummary[];
}

export const ProductList: React.FC<ProductListProps> = ({ products }) => {
  return (
    <div className="flex flex-col gap-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} compact={true} />
      ))}
    </div>
  );
};
