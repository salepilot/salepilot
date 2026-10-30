import React from 'react';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';

interface CheckoutLayoutProps {
  children: React.ReactNode;
}

/**
 * Contenedor del checkout. El marco de la tienda (cabecera y pie con datos del vendedor)
 * lo aporta StorefrontRoot, así que aquí solo se acota el ancho.
 */
export const CheckoutLayout: React.FC<CheckoutLayoutProps> = ({ children }) => {
  return <div className={`${PAGE_WIDTH_CLASSES.detail} py-6 sm:py-8`}>{children}</div>;
};
