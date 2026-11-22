import React from 'react';
import { COUNT_BADGE_CLASSES, COUNT_BADGE_DEFAULT_MAX, ROLE_IMG } from './countBadge.constants';

export interface CountBadgeProps {
  count: number;
  /** Tope visible: por encima se muestra `overflowLabel` (por defecto `max+`). */
  max?: number;
  /** Texto del desborde, desde i18n si debe traducirse (p. ej. «9+»). */
  overflowLabel?: string;
  /**
   * Etiqueta accesible con el número exacto («3 mensajes sin leer»). Sin ella la burbuja es decorativa
   * y se oculta a los lectores de pantalla (el significado debe ir en otro elemento).
   */
  label?: string;
  className?: string;
}

/**
 * Burbuja numérica (no leídos, pedidos, filtros activos). Texto de 12 px como mínimo, nunca se parte y
 * crece con el número. Un cero no se pinta: quien la usa decide si mostrarla.
 */
export const CountBadge: React.FC<CountBadgeProps> = ({
  count,
  max = COUNT_BADGE_DEFAULT_MAX,
  overflowLabel,
  label,
  className = '',
}) => {
  const text = count > max ? overflowLabel ?? `${max}+` : String(count);
  return (
    <span role={label ? ROLE_IMG : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={`${COUNT_BADGE_CLASSES} ${className}`}>
      {label ? <span aria-hidden="true">{text}</span> : text}
    </span>
  );
};
