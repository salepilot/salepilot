import React, { useId } from 'react';
import { Accordion } from '../../organisms/Accordion';

export interface FaqItem {
  question: string;
  answer: string;
}

interface FaqBlockProps {
  title: string;
  items: readonly FaqItem[];
  className?: string;
}

/** Preguntas frecuentes que escribe el negocio (hasta 6). Sin preguntas no se muestra. Textos simples, sin HTML. */
export const FaqBlock: React.FC<FaqBlockProps> = ({ title, items, className = '' }) => {
  const headingId = useId();
  if (items.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className={`flex flex-col gap-6 ${className}`}>
      <h2 id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
        {title}
      </h2>
      <Accordion
        headingLevel="h3"
        items={items.map((item, index) => ({
          id: String(index),
          title: item.question,
          content: <p className="whitespace-pre-line">{item.answer}</p>,
        }))}
      />
    </section>
  );
};
