import React, { useId, useState } from 'react';
import { Icon } from '../atoms/Icon';

export interface AccordionItem {
  id: string;
  title: React.ReactNode;
  content: React.ReactNode;
}

export type AccordionHeadingLevel = 'h2' | 'h3' | 'h4';

interface AccordionProps {
  items: readonly AccordionItem[];
  /** Panel abierto al inicio (uno solo a la vez). `null` = todos cerrados. */
  defaultOpenId?: string | null;
  /** Nivel de los títulos: el que sigue al encabezado de la sección que lo contiene. */
  headingLevel?: AccordionHeadingLevel;
  className?: string;
}

/**
 * Acordeón de un solo panel abierto: cada título es un botón dentro de un encabezado (`aria-expanded`,
 * `aria-controls`) y cada panel una región etiquetada por su título. Área táctil de 44 px y foco visible.
 */
export const Accordion: React.FC<AccordionProps> = ({ items, defaultOpenId = null, headingLevel = 'h3', className = '' }) => {
  const baseId = useId();
  const [openId, setOpenId] = useState<string | null>(defaultOpenId);
  const Heading = headingLevel;

  return (
    <div className={`space-y-3 ${className}`}>
      {items.map((item) => {
        const isOpen = openId === item.id;
        const buttonId = `${baseId}-button-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;
        return (
          <div
            key={item.id}
            className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] transition-colors"
          >
            <Heading className="m-0">
              <button
                type="button"
                id={buttonId}
                onClick={() => setOpenId(isOpen ? null : item.id)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                className="flex min-h-11 w-full items-center justify-between gap-4 p-4 text-left text-sm font-bold text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)] sm:p-5 sm:text-base"
              >
                <span className="min-w-0 break-words">{item.title}</span>
                <Icon
                  name="ChevronDown"
                  size={20}
                  className={`shrink-0 text-[var(--color-text-muted)] transition-transform duration-200 motion-reduce:transition-none ${
                    isOpen ? 'rotate-180 text-[var(--color-primary)]' : ''
                  }`}
                />
              </button>
            </Heading>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!isOpen}
              className="border-t border-[var(--color-border)]/50 px-4 pb-4 pt-3 text-sm leading-relaxed text-[var(--color-text-muted)] sm:px-5 sm:pb-5"
            >
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// eslint-disable-next-line i18next/no-literal-string -- nombre del componente para las herramientas de desarrollo
Accordion.displayName = 'Accordion';
