import React from 'react';
import { Skeleton } from '../atoms/Skeleton';
import { BackButton } from './BackButton';

import type { HeaderHeadingLevel } from './PageHeader';

export interface DetailHeaderProps {
  /** Título de la pantalla (`h1`): un sustantivo que nombra lo que se ve. */
  title: React.ReactNode;
  /** Ref del `h1` para llevarle el foco al cargar. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** Ruta padre de respaldo del botón de retorno. */
  backFallback: string;
  /** Etiqueta accesible del retorno; por defecto, «Volver». */
  backLabel?: string;
  /** Estados o marcas junto al título (insignias). */
  badges?: React.ReactNode;
  /** Línea de apoyo bajo el título. */
  subtitle?: React.ReactNode;
  /** Acciones de la pantalla: a la derecha desde `sm`, apiladas a ancho completo debajo. */
  actions?: React.ReactNode;
  /**
   * Mientras carga la ficha: el retorno ya funciona y el título y el subtítulo son esqueletos con su
   * tamaño final, así el encabezado no salta cuando llegan los datos.
   */
  isLoading?: boolean;
  /** Nivel del título (por defecto `h1`); otro nivel sirve para mostrar el encabezado dentro de otra página. */
  headingLevel?: HeaderHeadingLevel;
  className?: string;
}

/**
 * Encabezado de ficha, alta y edición (Page-level Master-Detail): el retorno va siempre a la izquierda
 * del título, en la misma fila, y las acciones se alinean a la derecha. Una sola estructura para todas
 * las pantallas de detalle del panel.
 */
export const DetailHeader: React.FC<DetailHeaderProps> = ({
  title,
  headingRef,
  backFallback,
  backLabel,
  badges,
  subtitle,
  actions,
  isLoading = false,
  headingLevel = 'h1',
  className = '',
}) => {
  const Heading = headingLevel;
  return (
  <div className={`flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center ${className}`}>
    <div className="flex min-w-0 items-center gap-3">
      <BackButton fallback={backFallback} {...(backLabel ? { label: backLabel } : {})} className="shrink-0" />
      {isLoading ? (
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-8 w-48 max-w-full rounded-xl" />
          <Skeleton className="h-4 w-64 max-w-full rounded-lg" />
        </div>
      ) : (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Heading
              ref={headingRef}
              tabIndex={-1}
              className="break-words text-2xl font-bold text-[var(--color-text)] outline-none"
            >
              {title}
            </Heading>
            {badges}
          </div>
          {subtitle && <p className="text-sm text-[var(--color-text-muted)]">{subtitle}</p>}
        </div>
      )}
    </div>
    {!isLoading && actions && (
      <div data-write="true" className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        {actions}
      </div>
    )}
  </div>
  );
};
