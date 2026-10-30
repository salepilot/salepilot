import React from 'react';
import { Icon, type IconName } from '../atoms/Icon';
import { CHIP_BASE, CHIP_DISPLAY_NAME, CHIP_SHAPES, CHIP_TONES } from './chip.styles';

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Estado de un chip que se activa y desactiva; sin valor, es una acción puntual (sin `aria-pressed`). */
  pressed?: boolean;
  /** `rounded` para controles de herramientas; `pill` para respuestas rápidas. */
  shape?: keyof typeof CHIP_SHAPES;
  icon?: IconName;
}

/** Botón compacto con texto (filtros, interruptores y respuestas rápidas). 44 px de alto táctil. */
export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  ({ pressed, shape = 'rounded', icon, className = '', type = 'button', children, ...props }, ref) => {
    const tone = shape === 'pill' ? CHIP_TONES.outline : pressed ? CHIP_TONES.pressed : CHIP_TONES.idle;
    return (
      <button
        ref={ref}
        type={type}
        aria-pressed={pressed}
        className={`${CHIP_BASE} ${CHIP_SHAPES[shape]} ${tone} ${className}`}
        {...props}
      >
        {icon && <Icon name={icon} size={13} />}
        <span>{children}</span>
      </button>
    );
  },
);

Chip.displayName = CHIP_DISPLAY_NAME;
