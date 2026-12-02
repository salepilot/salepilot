import React from 'react';
import type { SectionComponentProps } from '../../../../renderer/types';

/**
 * La página construye el bloque de compra con los componentes reales de la ficha (galería, precio, variantes,
 * cantidad, carrito y aviso legal) y lo entrega al renderizador. La sección solo decide su lugar en el orden.
 */
export const ProductInfoSection: React.FC<SectionComponentProps> = ({ context }) =>
  context.productPage?.info ? <>{context.productPage.info}</> : null;
