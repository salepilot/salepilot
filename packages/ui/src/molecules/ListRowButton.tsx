import React from 'react';
import { LIST_ROW_ACTIVE, LIST_ROW_BASE, LIST_ROW_DISPLAY_NAME, LIST_ROW_IDLE } from './segmentedControl.styles';

export interface ListRowButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Fila abierta o seleccionada: se marca con color y `aria-current`. */
  active?: boolean;
}

/**
 * Fila pulsable de una lista (bandeja, respuestas rápidas). Es un `<button>` con contenido libre;
 * el padding y el diseño interno los define quien la usa.
 */
export const ListRowButton = React.forwardRef<HTMLButtonElement, ListRowButtonProps>(
  ({ active = false, className = '', type = 'button', children, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-current={active ? 'true' : undefined}
      className={`${LIST_ROW_BASE} ${active ? LIST_ROW_ACTIVE : LIST_ROW_IDLE} ${className}`}
      {...props}
    >
      {children}
    </button>
  ),
);

ListRowButton.displayName = LIST_ROW_DISPLAY_NAME;
