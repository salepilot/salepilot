import React from 'react';
import { useStoreTheme } from '@/shared/theme';

interface StoreLogoProps {
  /** Nombre del negocio; se usa como texto alternativo y como respaldo textual. */
  businessName?: string | undefined;
  /** Texto de respaldo cuando la tienda todavía no tiene nombre configurado. */
  fallbackLabel: string;
  /** En el hero el logo es decorativo: el titular ya anuncia el negocio. */
  decorative?: boolean;
  className?: string;
  imageClassName?: string;
  textClassName?: string;
}

/**
 * Logotipo de la tienda. Toma la URL validada del contexto del tema, así que
 * reacciona a los cambios de configuración sin volver a leer el contrato.
 */
export const StoreLogo: React.FC<StoreLogoProps> = ({
  businessName,
  fallbackLabel,
  decorative = false,
  className = '',
  imageClassName = 'h-8 w-auto object-contain',
  textClassName = 'font-bold text-xl tracking-tight text-[var(--color-text)]',
}) => {
  const { logoUrl } = useStoreTheme();
  const label = businessName || fallbackLabel;

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={decorative ? '' : label}
        aria-hidden={decorative ? 'true' : undefined}
        className={`${imageClassName} ${className}`}
      />
    );
  }

  // Sin logo, el hero no repite el nombre: su titular ya lo muestra.
  if (decorative) return null;

  return <span className={`${textClassName} ${className}`}>{label}</span>;
};
