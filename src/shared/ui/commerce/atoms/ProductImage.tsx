import React from 'react';
import { Icon } from '../../atoms/Icon';
import { ASPECT_RATIO_CLASSES } from './productImage.constants';

interface ProductImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  aspectRatio?: 'square' | 'video' | 'portrait' | 'landscape' | 'free';
  priority?: boolean;
  /** Imagen dentro de un enlace que ya tiene nombre propio: se anuncia vacía para no repetirlo. */
  decorative?: boolean;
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
  decorative = false,
  className = '',
  loading,
  fetchPriority,
  ...props
}) => {
  // El error es de una dirección concreta: si la imagen cambia (p. ej. al guardar, de la URL temporal a la del servidor), se reintenta.
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const hasError = failedSrc === src;

  if (hasError || !src) {
    return (
      <div 
        className={`${ASPECT_RATIO_CLASSES[aspectRatio]} w-full bg-[var(--color-surface-subtle)] flex flex-col items-center justify-center p-4 text-center gap-2 ${className}`}
      >
        <Icon size={28} name="ImageOff" className="w-7 h-7 opacity-50" />
        <span className="text-[10px] text-[var(--color-text-subtle)] font-medium truncate max-w-full px-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`${ASPECT_RATIO_CLASSES[aspectRatio]} overflow-hidden bg-[var(--color-surface-subtle)] ${className}`}>
      <img
        src={src}
        alt={decorative ? '' : alt}
        onError={() => setFailedSrc(src)}
        loading={priority ? 'eager' : loading || 'lazy'}
        fetchPriority={priority ? 'high' : fetchPriority || 'auto'}
        className={`w-full h-full object-cover transition-opacity duration-300 ${className}`}
        {...props}
      />
    </div>
  );
};
