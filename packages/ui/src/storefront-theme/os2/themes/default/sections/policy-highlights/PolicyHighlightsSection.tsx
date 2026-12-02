import React from 'react';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Resumen de políticas que ya construye la página; la sección solo le da un lugar en el orden. */
export const PolicyHighlightsSection: React.FC<SectionComponentProps> = ({ context }) =>
  context.policies ? <>{context.policies}</> : null;
