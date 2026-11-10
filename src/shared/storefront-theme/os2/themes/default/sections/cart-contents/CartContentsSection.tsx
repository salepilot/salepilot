import React from 'react';
import type { SectionComponentProps } from '../../../../renderer/types';

/** La página arma el carrito con sus componentes reales y estados; el documento solo decide su lugar. */
export const CartContentsSection: React.FC<SectionComponentProps> = ({ context }) =>
  context.cartPage?.content ? <>{context.cartPage.content}</> : null;
