import React from 'react';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  srcset?: string;
  sizes?: string;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  className,
  srcset,
  sizes,
}) => {
  return (
    <div className={`relative overflow-hidden bg-gray-100 aspect-square rounded-xl ${className}`}>
      <img
        src={src}
        srcSet={srcset}
        sizes={sizes || '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw'}
        alt={alt || 'Imagen de producto'}
        loading="lazy"
        decoding="async"
        fetchPriority="low"
        className="w-full h-full object-cover transition-opacity duration-500 ease-in-out"
        onError={(e) => {
          (e.target as HTMLImageElement).src = 'https://placehold.co/600x600?text=Sin+Imagen';
        }}
      />
    </div>
  );
};
