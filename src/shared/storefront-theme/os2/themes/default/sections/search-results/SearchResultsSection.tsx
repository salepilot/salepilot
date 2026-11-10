import React from 'react';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Igual que la colección: la página arma el buscador y los resultados y el documento solo los coloca. */
export const SearchResultsSection: React.FC<SectionComponentProps> = ({ context }) =>
  context.listingPage?.content ? <>{context.listingPage.content}</> : null;
