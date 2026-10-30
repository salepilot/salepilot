import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS } from './atoms.styles';

export interface LinkButtonProps extends LinkProps {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

/**
 * Enlace interno con la apariencia y el foco visible de `Button`.
 * Se usa cuando la acción navega: conserva las ventajas de un enlace real
 * (abrir en otra pestaña, menú contextual) sin duplicar estilos del Design System.
 */
export const LinkButton = React.forwardRef<HTMLAnchorElement, LinkButtonProps>(
  ({ variant = 'primary', size = 'md', fullWidth = false, className = '', children, ...props }, ref) => (
    <Link
      ref={ref}
      className={`${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...props}
    >
      <span className="inline-flex items-center justify-center gap-2 text-center">{children}</span>
    </Link>
  ),
);

// eslint-disable-next-line i18next/no-literal-string -- nombre del componente para las herramientas de desarrollo
LinkButton.displayName = 'LinkButton';
