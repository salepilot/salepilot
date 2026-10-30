import React from 'react';

interface StoreLogoProps {
  /** Nombre del negocio; se usa como texto visible y alternativo. */
  businessName?: string | undefined;
  /** Texto de respaldo cuando la tienda todavía no tiene nombre configurado. */
  fallbackLabel: string;
  /** En el hero el nombre ya lo anuncia el titular: no se repite. */
  decorative?: boolean;
  className?: string;
  textClassName?: string;
}

/**
 * Identidad textual de la tienda. Todas las tiendas usan el mismo tema visual:
 * no hay logotipo ni colores configurables por negocio.
 */
export const StoreLogo: React.FC<StoreLogoProps> = ({
  businessName,
  fallbackLabel,
  decorative = false,
  className = '',
  textClassName = 'font-bold text-xl tracking-tight text-[var(--color-text)]',
}) => {
  if (decorative) return null;

  return (
    <span className={`${textClassName} ${className}`}>
      {businessName || fallbackLabel}
    </span>
  );
};
