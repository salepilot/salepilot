import React, { useId } from 'react';
import { Card } from '../../atoms/Card';
import { RESPONSIVE_GRID } from '../../responsive.constants';

export interface Testimonial {
  quote: string;
  author: string;
}

interface TestimonialsBlockProps {
  title: string;
  items: readonly Testimonial[];
  className?: string;
}

/**
 * Opiniones de clientes que el negocio escribió o autorizó (hasta 3). Solo texto y nombre: sin calificaciones,
 * estrellas ni cifras que el sistema no pueda sostener. Sin opiniones no se muestra.
 */
export const TestimonialsBlock: React.FC<TestimonialsBlockProps> = ({ title, items, className = '' }) => {
  const headingId = useId();
  if (items.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className={`flex flex-col gap-6 ${className}`}>
      <h2 id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
        {title}
      </h2>
      <ul className={RESPONSIVE_GRID.entity}>
        {items.map((item, index) => (
          <li key={`${index}-${item.author}`}>
            <Card className="h-full">
              <figure className="flex h-full flex-col justify-between gap-4">
                <blockquote className="text-sm leading-relaxed text-[var(--color-text)]">
                  <p className="whitespace-pre-line break-words">{item.quote}</p>
                </blockquote>
                <figcaption className="text-sm font-semibold text-[var(--color-text-muted)]">{item.author}</figcaption>
              </figure>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
};
