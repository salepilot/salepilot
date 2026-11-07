import type React from 'react';
import type { StoreAppearanceImage } from '../../appearance.constants';

/**
 * Puerto de selección de imagen. El motor OS 2.0 no conoce la biblioteca de medios de ninguna feature:
 * quien lo usa entrega un renderizador que abre su biblioteca, recorta y sube la imagen.
 */
export interface SchemaImagePickerProps {
  id: string;
  label: string;
  value: StoreAppearanceImage | null;
  onChange: (value: StoreAppearanceImage | null) => void;
  disabled: boolean;
  /** Tipo de la sección que contiene el campo; permite elegir el recorte y el destino de la subida. */
  sectionType: string;
}

export type SchemaImagePickerRenderer = (props: SchemaImagePickerProps) => React.ReactNode;
