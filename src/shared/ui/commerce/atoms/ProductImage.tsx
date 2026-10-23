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
    <div className={`relative overflow-hidden bg-gray-100 ${className}`}>
      <img
        src={src}
        srcSet={srcset}
        sizes={sizes}
        alt={alt || 'Imagen de producto'}
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover transition-opacity duration-300"
        onError={(e) => {
          (e.target as HTMLImageElement).src = 'https://placehold.co/600x600?text=Sin+Imagen';
        }}
      />
    </div>
  );
};
