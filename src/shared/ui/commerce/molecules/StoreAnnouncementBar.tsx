import React from 'react';

interface StoreAnnouncementBarProps {
  /** Anuncio escrito por el negocio (texto simple). Vacío = no se pinta nada. */
  text: string | null | undefined;
  /** Nombre accesible de la región (por ejemplo «Anuncio de la tienda»). */
  label: string;
  className?: string;
}

/**
 * Franja superior con un anuncio del negocio. Usa el color principal de la apariencia (texto con contraste
 * validado) y no lleva enlaces ni HTML: una señal, un significado. Se recorta a dos líneas con el texto completo
 * en `title`. Sin texto no ocupa espacio.
 */
export const StoreAnnouncementBar: React.FC<StoreAnnouncementBarProps> = ({ text, label, className = '' }) => {
  const message = text?.trim();
  if (!message) return null;

  return (
    <div
      role="region"
      aria-label={label}
      className={`bg-[var(--primary-color)] px-4 py-2 text-center text-xs font-medium text-[var(--primary-color-contrast)] sm:text-sm ${className}`}
    >
      <p className="mx-auto line-clamp-2 max-w-7xl break-words" title={message}>
        {message}
      </p>
    </div>
  );
};
