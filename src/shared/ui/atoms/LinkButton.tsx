import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS } from './atoms.styles';

export interface LinkButtonProps extends LinkProps {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost' | 'inverse';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

const FULL_WIDTH = 'w-full';
const EXTERNAL_URL = /^https?:\/\//;

/**
 * Enlace interno con la apariencia y el foco visible de `Button`.
 * Con una URL absoluta (otro host) renderiza un <a> con la misma apariencia.
 * Se usa cuando la acción navega: conserva las ventajas de un enlace real
 * (abrir en otra pestaña, menú contextual) sin duplicar estilos del Design System.
 */
export const LinkButton = React.forwardRef<HTMLAnchorElement, LinkButtonProps>(
  ({ variant = 'primary', size = 'md', fullWidth = false, className = '', children, to, ...props }, ref) => {
    const classes = `${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${fullWidth ? FULL_WIDTH : ''} ${className}`;
    const content = <span className="inline-flex items-center justify-center gap-2 text-center">{children}</span>;
    if (typeof to === 'string' && EXTERNAL_URL.test(to)) {
      return (
        <a ref={ref} href={to} className={classes} {...props}>
          {content}
        </a>
      );
    }
    return (
      <Link ref={ref} to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  },
);

// eslint-disable-next-line i18next/no-literal-string -- nombre del componente para las herramientas de desarrollo
LinkButton.displayName = 'LinkButton';
