import React from 'react';
import type { SectionComponentProps } from '../../../../renderer/types';

/**
 * La página construye el listado con sus componentes reales (migas, filtros, orden, rejilla y estados) y lo
 * entrega al renderizador. La sección solo decide su lugar en el orden.
 */
export const CollectionListingSection: React.FC<SectionComponentProps> = ({ context }) =>
  context.listingPage?.content ? <>{context.listingPage.content}</> : null;
