import React from 'react';
import {
  SEGMENT_BASE,
  SEGMENT_DISPLAY_NAME,
  SEGMENT_GROUP,
  SEGMENT_SELECTED,
  SEGMENT_UNSELECTED,
} from './segmentedControl.styles';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Icono decorativo antes de la etiqueta (icono + texto). */
  icon?: React.ReactNode;
  /** Contenido extra tras la etiqueta (por ejemplo, un `Badge` de ahorro). */
  adornment?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Nombre accesible del grupo. */
  label: string;
  /**
   * `radio`: una opción exclusiva (`radiogroup`, p. ej. el intervalo de cobro).
   * `pressed`: vistas o filtros con botones que anuncian su estado con `aria-pressed`.
   */
  semantics?: 'radio' | 'pressed';
  /** Las opciones se reparten el ancho disponible (barras de vistas). */
  fill?: boolean;
  className?: string;
}

/** Control segmentado: elige una opción entre pocas, siempre visibles. 44 px de alto táctil. */
export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  label,
  semantics = 'radio',
  fill = false,
  className = '',
}: SegmentedControlProps<T>) => {
  const isRadio = semantics === 'radio';

  return (
    <div
      role={isRadio ? 'radiogroup' : 'group'}
      aria-label={label}
      className={`${SEGMENT_GROUP} ${fill ? 'flex w-full' : 'inline-flex'} ${className}`}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            {...(isRadio ? { role: 'radio', 'aria-checked': selected } : { 'aria-pressed': selected })}
            onClick={() => onChange(option.value)}
            className={`${SEGMENT_BASE} ${fill ? 'flex-1' : ''} ${selected ? SEGMENT_SELECTED : SEGMENT_UNSELECTED}`}
          >
            {option.icon}
            {option.label}
            {option.adornment}
          </button>
        );
      })}
    </div>
  );
};

SegmentedControl.displayName = SEGMENT_DISPLAY_NAME;
