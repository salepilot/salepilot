import React, { useId } from 'react';

export interface Partner {
  name: string;
  url: string;
  width: number;
  height: number;
}

interface PartnersBlockProps {
  title: string;
  items: readonly Partner[];
  className?: string;
}

/**
 * Logos de marcas, aliados o medios de pago que el negocio puede mostrar (hasta 6). El nombre es el texto
 * alternativo; las medidas reales evitan saltos de diseño al cargar. Sin logos no se muestra.
 */
export const PartnersBlock: React.FC<PartnersBlockProps> = ({ title, items, className = '' }) => {
  const headingId = useId();
  if (items.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className={`flex flex-col gap-6 ${className}`}>
      <h2 id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
        {title}
      </h2>
      <ul className="flex flex-wrap items-center gap-x-8 gap-y-6">
        {items.map((item, index) => (
          <li key={`${index}-${item.url}`} className="flex h-12 items-center">
            <img
              src={item.url}
              alt={item.name}
              width={item.width}
              height={item.height}
              loading="lazy"
              decoding="async"
              className="h-10 w-auto max-w-[9rem] object-contain"
            />
          </li>
        ))}
      </ul>
    </section>
  );
};
