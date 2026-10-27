import React from 'react';

interface ProductImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  aspectRatio?: 'square' | 'video' | 'portrait' | 'landscape';
  priority?: boolean;
  className?: string;
}

/**
 * Componente de imagen de producto optimizado con control de prioridad,
 * relación de aspecto fija y fallback ante errores.
 */
export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  aspectRatio = 'square',
  priority = false,
  className = '',
  loading,
  fetchPriority,
  ...props
}) => {
  const [hasError, setHasError] = React.useState(false);

  const aspectRatioClasses = {
    square: 'aspect-square',
    video: 'aspect-video',
    portrait: 'aspect-[3/4]',
    landscape: 'aspect-[4/3]',
  };

  if (hasError || !src) {
    return (
      <div 
        className={`${aspectRatioClasses[aspectRatio]} w-full bg-gray-100 flex flex-col items-center justify-center p-4 text-center gap-2 ${className}`}
      >
        <span className="text-2xl opacity-50">🖼️</span>
        <span className="text-[10px] text-gray-400 font-medium truncate max-w-full px-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectRatioClasses[aspectRatio]} overflow-hidden bg-gray-50 ${className}`}>
      <img
        src={src}
        alt={alt}
        onError={() => setHasError(true)}
        loading={priority ? 'eager' : loading || 'lazy'}
        fetchPriority={priority ? 'high' : fetchPriority || 'auto'}
        className={`w-full h-full object-cover transition-opacity duration-300 ${className}`}
        {...props}
      />
    </div>
  );
};
