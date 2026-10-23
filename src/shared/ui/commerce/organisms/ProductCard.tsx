import React from 'react';
import { ProductSummary } from '../../../commerce/types';
import { Price } from '../atoms/Price';

interface ProductCardProps {
  product: ProductSummary;
  compact?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, compact = false }) => {
  return (
    <div className={`border rounded-lg p-4 flex ${compact ? 'gap-2' : 'flex-col gap-4'}`}>
      <img src={product.imageUrl} alt={product.name} className={`object-cover rounded ${compact ? 'w-16 h-16' : 'w-full h-48'}`} />
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">{product.name}</h3>
        <Price currentPrice={product.price} />
      </div>
    </div>
  );
};
