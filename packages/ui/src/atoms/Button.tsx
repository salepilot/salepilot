import React from 'react';
import { Loader2 } from 'lucide-react';
import { BUTTON_BASE, BUTTON_SIZES, BUTTON_VARIANTS } from './atoms.styles';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ghost' | 'inverse' | undefined;
  size?: 'sm' | 'md' | 'lg' | undefined;
  isLoading?: boolean | undefined;
  fullWidth?: boolean | undefined;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  className = '',
  disabled,
  type = 'button',
  onClick,
  ...props
}) => {
  // Cargando NO usa `disabled`: así el botón conserva el foco del teclado (y el lector de pantalla lo sigue
  // anunciando) mientras dura la espera. El clic y el envío del formulario se bloquean a mano.
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (isLoading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  return (
    <button
      type={type}
      className={`${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${
        fullWidth ? 'w-full' : ''
      } ${isLoading ? 'cursor-progress pointer-events-none' : ''} ${className}`}
      disabled={disabled}
      aria-disabled={isLoading || undefined}
      aria-busy={isLoading}
      onClick={handleClick}
      {...props}
    >
      {isLoading && (
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <Loader2 className="w-4 h-4 animate-spin" />
        </span>
      )}
      {/* El contenido se conserva (transparente) para que el botón no cambie de ancho ni pierda su nombre accesible. */}
      <span className={`inline-flex items-center justify-center gap-2 text-center ${isLoading ? 'opacity-0' : ''}`}>
        {children}
      </span>
    </button>
  );
};
