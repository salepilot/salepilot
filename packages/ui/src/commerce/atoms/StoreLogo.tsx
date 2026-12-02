import React from 'react';
import type { StoreAppearanceImage } from '../../storefront-theme/appearance.constants';

interface StoreLogoProps {
  /** Nombre del negocio; se usa como texto visible y alternativo. */
  businessName?: string | undefined;
  /** Texto de respaldo cuando la tienda todavía no tiene nombre configurado. */
  fallbackLabel: string;
  /** Logo subido por el negocio (con texto alternativo). Sin él se muestra el nombre. */
  image?: StoreAppearanceImage | null | undefined;
  /** En el hero el nombre ya lo anuncia el titular: no se repite. */
  decorative?: boolean;
  className?: string;
  textClassName?: string;
}

const LOGO_IMAGE_CLASSES = 'h-10 w-auto max-w-48 shrink-0 object-contain';

/**
 * Identidad de la tienda: el logo del negocio si lo subió y, si no, su nombre en texto.
 * Los colores y la tipografía salen de la apariencia publicada, nunca de aquí.
 */
export const StoreLogo: React.FC<StoreLogoProps> = ({
  businessName,
  fallbackLabel,
  image = null,
  decorative = false,
  className = '',
  textClassName = 'font-bold text-xl tracking-tight text-[var(--color-text)]',
}) => {
  if (decorative) return null;

  if (image) {
    return <img src={image.url} alt={image.alt} width={image.width} height={image.height} className={`${LOGO_IMAGE_CLASSES} ${className}`} />;
  }

  return (
    <span className={`${textClassName} ${className}`}>
      {businessName || fallbackLabel}
    </span>
  );
};
