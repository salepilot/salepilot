import React from 'react';

interface CheckoutLayoutProps {
  children: React.ReactNode;
}

/**
 * Contenedor del checkout. El marco de la tienda (cabecera y pie con datos del vendedor)
 * lo aporta StorefrontRoot, así que aquí solo se acota el ancho.
 */
export const CheckoutLayout: React.FC<CheckoutLayoutProps> = ({ children }) => {
  return <div className="w-full max-w-5xl mx-auto px-4 py-6 sm:py-8">{children}</div>;
};
