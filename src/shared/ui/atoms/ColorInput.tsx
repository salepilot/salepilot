import React, { forwardRef } from 'react';
import { COLOR_INPUT_CLASSES, COLOR_INPUT_DISPLAY_NAME } from './card.styles';

export type ColorInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  /** `FormField` lo pasa a los controles; un input nativo no debe recibirlo como atributo. */
  error?: boolean;
};

/** Selector de color nativo con área táctil de 44 px. Exige `aria-label` o una etiqueta asociada. */
export const ColorInput = forwardRef<HTMLInputElement, ColorInputProps>(
  ({ className = '', error = false, ...props }, ref) => (
    <input
      ref={ref}
      type="color"
      aria-invalid={error ? true : undefined}
      className={`${COLOR_INPUT_CLASSES} ${className}`}
      {...props}
    />
  ),
);

ColorInput.displayName = COLOR_INPUT_DISPLAY_NAME;
