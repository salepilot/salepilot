import type { ReactNode } from 'react';

export interface LoadingRegionProps {
  /** Texto `sr-only` que se anuncia una sola vez («Cargando»), ya traducido por la app. */
  label: string;
  children: ReactNode;
  className?: string | undefined;
}

/**
 * Patrón de carga de 1F: los `Skeleton` son decorativos (`aria-hidden`); cada pantalla o sección los envuelve en UN
 * contenedor `role="status"` con `aria-busy` y el texto `sr-only` «Cargando», para anunciarlo una sola vez.
 */
export const LoadingRegion = ({ label, children, className = '' }: LoadingRegionProps) => (
  <div role="status" aria-busy="true" className={className}>
    <span className="sr-only">{label}</span>
    {children}
  </div>
);
