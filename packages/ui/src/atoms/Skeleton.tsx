import React from 'react';

import { SKELETON_BASE, SKELETON_VARIANTS } from './atoms.styles';

/**
 * Marcador de carga decorativo: va oculto a lectores de pantalla. Quien lo usa envuelve el conjunto en UN
 * contenedor con `role="status"`, `aria-busy` y un texto `sr-only` («Cargando»), para que se anuncie una sola vez.
 */
export interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  variant = 'rectangular',
  width,
  height,
}) => {
  const style: React.CSSProperties = {
    width: width !== undefined ? width : undefined,
    height: height !== undefined ? height : undefined,
  };

  return (
    <div
      aria-hidden="true"
      className={`${SKELETON_BASE} ${SKELETON_VARIANTS[variant]} ${className}`}
      style={style}
    />
  );
};
