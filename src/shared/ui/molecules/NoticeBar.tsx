import React from 'react';
import { Icon } from '../atoms/Icon';
import { IconButton } from './IconButton';

export type NoticeBarTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral' | 'subtle';

const TONE_CLASS: Record<NoticeBarTone, string> = {
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
  success: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]',
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
  danger: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]',
  neutral: 'bg-[var(--color-surface-subtle)] text-[var(--color-text)]',
  subtle: 'bg-[var(--color-surface)] text-[var(--color-text-muted)]',
};

export interface NoticeBarProps {
  /** Tono del aviso; usa los tokens del tema, no colores sueltos. */
  tone?: NoticeBarTone;
  icon?: React.ReactNode;
  /** Texto o contenido del aviso. Es lo único que se anuncia como región viva. */
  message: React.ReactNode;
  /** Acción a la derecha (normalmente un `LinkButton`). */
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  /** `alert` para lo que interrumpe; `status` para información. */
  role?: 'status' | 'alert';
  className?: string;
}

/**
 * Franja de aviso del sistema, encima del contenido: estado de la cuenta, conexión o
 * mantenimiento. Solo el mensaje es región viva; las acciones y el cierre quedan fuera para
 * que el lector no anuncie controles como parte del aviso. No se usa para promociones ni tareas.
 */
export const NoticeBar: React.FC<NoticeBarProps> = ({
  tone = 'info',
  icon,
  message,
  action,
  onDismiss,
  dismissLabel,
  role = 'status',
  className = '',
}) => (
  <div
    className={`flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)]/40 px-3 py-1.5 text-xs font-medium sm:px-6 sm:text-sm ${TONE_CLASS[tone]} ${className}`}
  >
    <div className="flex min-w-0 items-center gap-2">
      {icon && (
        <span aria-hidden="true" className="shrink-0">
          {icon}
        </span>
      )}
      <span role={role} aria-live={role === 'status' ? 'polite' : undefined}>
        {message}
      </span>
    </div>
    <div className="flex shrink-0 items-center gap-1 ml-auto">
      {action}
      {onDismiss && dismissLabel && (
        <IconButton variant="ghost" size="sm" onClick={onDismiss} aria-label={dismissLabel}>
          <Icon name="X" size={16} />
        </IconButton>
      )}
    </div>
  </div>
);

// eslint-disable-next-line i18next/no-literal-string -- nombre del componente para las herramientas de desarrollo
NoticeBar.displayName = 'NoticeBar';
