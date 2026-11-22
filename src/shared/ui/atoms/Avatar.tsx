import React, { useState } from 'react';
import { AVATAR_SIZES } from './atoms.styles';

export interface AvatarProps {
  src?: string | null | undefined;
  alt?: string | undefined;
  name?: string | undefined;
  size?: 'sm' | 'md' | 'lg' | 'xl' | undefined;
  /** `contain` muestra la imagen completa (logos) en vez de recortarla para llenar el círculo. */
  imageFit?: 'cover' | 'contain' | undefined;
  className?: string | undefined;
}

const IMAGE_FIT_CLASSES = {
  cover: 'object-cover',
  contain: 'object-contain p-[15%]',
} as const;

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt = '',
  name = '',
  size = 'md',
  imageFit = 'cover',
  className = '',
}) => {
  const [imageError, setImageError] = useState(false);

  const getInitials = (n: string) => {
    if (!n) return '?';
    const parts = n.trim().split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
    }
    return (parts[0]?.[0] ?? '?').toUpperCase();
  };

  const showImage = src && !imageError;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)] font-semibold border border-[var(--color-border)] overflow-hidden select-none ${AVATAR_SIZES[size]} ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt || name}
          onError={() => setImageError(true)}
          className={`w-full h-full ${IMAGE_FIT_CLASSES[imageFit]}`}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
};
