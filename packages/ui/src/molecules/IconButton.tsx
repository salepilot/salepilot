import React from 'react';
import { Loader2 } from 'lucide-react';
import { Tooltip } from './Tooltip';
import { BUTTON_VARIANTS, ICON_BUTTON_BASE, ICON_BUTTON_DISPLAY_NAME, ICON_BUTTON_SIZES } from '../atoms/atoms.styles';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
  /** Posición del tooltip con el nombre de la acción. */
  tooltipPosition?: 'top' | 'bottom' | 'left' | 'right';
  /** `false` lo desactiva (p. ej. cuando el nombre ya está visible al lado). */
  tooltip?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({
    'aria-label': ariaLabel,
    children,
    icon,
    variant = 'ghost',
    size = 'md',
    isLoading = false,
    className = '',
    disabled,
    type = 'button',
    title,
    tooltip = true,
    tooltipPosition = 'top',
    onClick,
    ...props
  }, ref) => {
    // Cargando no usa `disabled` para no perder el foco del teclado; el clic se bloquea a mano.
    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      if (isLoading) {
        event.preventDefault();
        return;
      }
      onClick?.(event);
    };

    const button = (
      <button
        ref={ref}
        type={type}
        aria-label={ariaLabel}
        className={`${ICON_BUTTON_BASE} ${ICON_BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${isLoading ? 'cursor-progress' : ''} ${className}`}
        disabled={disabled}
        aria-disabled={isLoading || undefined}
        aria-busy={isLoading}
        onClick={handleClick}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
        ) : (
          children || icon
        )}
      </button>
    );

    // El nombre accesible (o `title`) sale como tooltip propio; no se deja el `title` nativo para no duplicarlo.
    return tooltip ? (
      <Tooltip content={title ?? ariaLabel} position={tooltipPosition}>
        {button}
      </Tooltip>
    ) : (
      button
    );
  }
);

IconButton.displayName = ICON_BUTTON_DISPLAY_NAME;
