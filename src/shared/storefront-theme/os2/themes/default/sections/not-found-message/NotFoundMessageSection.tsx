import React from 'react';
import type { SectionComponentProps } from '../../../../renderer/types';

/** La página arma el mensaje y sus acciones; el documento solo decide su lugar entre las demás secciones. */
export const NotFoundMessageSection: React.FC<SectionComponentProps> = ({ context }) =>
  context.notFoundPage?.content ? <>{context.notFoundPage.content}</> : null;
