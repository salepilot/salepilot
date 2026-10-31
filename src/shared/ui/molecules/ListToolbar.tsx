import React from 'react';
import { useTranslation } from '@/shared/i18n';

export interface ListToolbarProps {
  /** Contador honesto del listado («Mostrando N»); se anuncia a lectores de pantalla al cambiar. */
  summary: React.ReactNode;
  /** Controles de la lista a la derecha: vista y columnas (`ViewModeToggle`), privacidad, acciones en bloque. */
  children?: React.ReactNode;
  /** Mientras carga, el contador dice «Cargando…» en lugar de una cifra falsa («Mostrando 0»). */
  isLoading?: boolean;
  className?: string;
}

/**
 * Barra bajo los filtros de un listado: contador a la izquierda y controles de vista a la derecha.
 * Una sola estructura para pedidos, contactos, catálogo, conversaciones y los canales del bot.
 */
export const ListToolbar: React.FC<ListToolbarProps> = ({ summary, children, isLoading = false, className = '' }) => {
  const { t } = useTranslation();
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 ${className}`}
    >
      <span className="px-2 text-xs font-medium text-[var(--color-text-muted)]" aria-live="polite">
        {isLoading ? t('common.loading') : summary}
      </span>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
};
