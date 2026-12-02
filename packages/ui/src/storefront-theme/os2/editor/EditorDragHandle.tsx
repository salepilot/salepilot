import React from 'react';
import { Icon } from '../../../atoms/Icon';

interface EditorDragHandleProps {
  label: string;
  disabled: boolean;
  onDragStart: (event: React.DragEvent<HTMLSpanElement>) => void;
  onDragEnd: () => void;
}

/**
 * Asa de arrastre decorativa (el teclado usa los botones de subir/bajar de cada fila). Mantiene un área
 * táctil de 44×44 px y no se anuncia: el nombre accesible vive en los botones de reordenamiento.
 */
export const EditorDragHandle: React.FC<EditorDragHandleProps> = ({ label, disabled, onDragStart, onDragEnd }) => (
  <span
    draggable={!disabled}
    aria-hidden="true"
    title={label}
    onDragStart={onDragStart}
    onDragEnd={onDragEnd}
    className={`flex h-11 w-11 shrink-0 items-center justify-center text-[var(--color-text-subtle)] ${
      disabled ? 'cursor-default opacity-50' : 'cursor-grab active:cursor-grabbing'
    }`}
  >
    <Icon name="GripVertical" size={16} />
  </span>
);
