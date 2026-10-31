import React from 'react';

export interface PageHeaderProps {
  /** Título de la pantalla (`h1`): un sustantivo que nombra lo que se ve. */
  title: string;
  /** Línea de apoyo bajo el título. */
  description?: string | undefined;
  /** Acciones de la pantalla: a la derecha desde `sm`, apiladas a ancho completo por debajo. */
  actions?: React.ReactNode;
  /** Ref del `h1` para llevarle el foco al cargar. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  className?: string;
}

/**
 * Encabezado de las pantallas de índice del panel (listados, resumen, ajustes): título, descripción y
 * acciones a la derecha. Su equivalente para fichas, altas y ediciones es `DetailHeader`, que además
 * lleva el retorno. Lo componen `PageShell` y las pantallas de índice.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, description, actions, headingRef, className = '' }) => (
  <header className={`flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center ${className}`}>
    <div className="min-w-0">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="break-words text-2xl font-bold text-[var(--color-text)] outline-none"
      >
        {title}
      </h1>
      {description && <p className="mt-1 text-sm text-[var(--color-text-muted)]">{description}</p>}
    </div>
    {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">{actions}</div>}
  </header>
);
