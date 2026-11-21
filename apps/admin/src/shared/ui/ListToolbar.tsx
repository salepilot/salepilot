import type { ReactNode } from 'react';
import { t } from '@/shared/i18n';

export interface ListToolbarProps {
  /** Contador honesto del listado («Mostrando N»); se anuncia a lectores de pantalla al cambiar. */
  summary: ReactNode;
  /** Controles de la lista a la derecha (indicador de recarga, vista). */
  children?: ReactNode;
  /** Mientras carga por primera vez, el contador dice «Cargando…» en lugar de una cifra falsa («Mostrando 0»). */
  isLoading?: boolean;
}

/** Barra bajo los filtros de un listado: contador a la izquierda y controles a la derecha. No es una tarjeta. */
export const ListToolbar = ({ summary, children, isLoading = false }: ListToolbarProps) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <span className="text-xs font-medium text-[var(--color-text-muted)]" aria-live="polite">
      {isLoading ? t('listing.loadingCount') : summary}
    </span>
    {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
  </div>
);
