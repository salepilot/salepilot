import React from 'react';
import { CARD_BASE, CARD_BUTTON_DISPLAY_NAME, CARD_BUTTON_INTERACTION, CARD_BUTTON_PRESSED } from './card.styles';

export interface CardButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  /** Estado de selección cuando la tarjeta funciona como opción de un filtro. */
  pressed?: boolean;
}

/**
 * Tarjeta que dispara una acción. Es un `<button>` real: teclado, foco y lector de pantalla sin ARIA añadido.
 * Su contenido es solo texto y presentación (los botones no admiten encabezados ni controles dentro).
 */
export const CardButton = React.forwardRef<HTMLButtonElement, CardButtonProps>(
  ({ children, className = '', pressed, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-pressed={pressed}
      className={`${CARD_BASE} ${CARD_BUTTON_INTERACTION} ${pressed ? CARD_BUTTON_PRESSED : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  ),
);

CardButton.displayName = CARD_BUTTON_DISPLAY_NAME;
