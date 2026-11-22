import type { ReactNode } from 'react';

export interface ListToolbarProps {
  /** Contador honesto del listado («Mostrando N»); se anuncia a lectores de pantalla al cambiar. */
  summary: ReactNode;
  /** Controles de la lista a la derecha: vista y columnas, privacidad, indicador de recarga, acciones en bloque. */
  children?: ReactNode;
  /** Mientras carga, el contador dice `loadingLabel` («Cargando…») en lugar de una cifra falsa («Mostrando 0»). */
  isLoading?: boolean | undefined;
  /** Texto del contador mientras carga, ya traducido por la app. */
  loadingLabel: string;
  className?: string | undefined;
}

/**
 * Barra bajo los filtros de un listado: contador a la izquierda y controles a la derecha. Una sola estructura para los
 * listados del panel y del Control Plane. No es una tarjeta: se separa de la lista solo con espacio.
 */
export const ListToolbar = ({ summary, children, isLoading = false, loadingLabel, className = '' }: ListToolbarProps) => (
  <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>
    <span className="text-xs font-medium text-[var(--color-text-muted)]" aria-live="polite">
      {isLoading ? loadingLabel : summary}
    </span>
    {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
  </div>
);
