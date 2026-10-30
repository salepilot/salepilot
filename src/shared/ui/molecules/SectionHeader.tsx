import React from 'react';

export interface SectionHeaderProps {
  /** Id del encabezado, para `aria-labelledby` de la sección. */
  id?: string;
  title: string;
  description?: string;
  level?: 'h2' | 'h3';
  /** Acciones a la derecha (por ejemplo, un `IconButton`). */
  actions?: React.ReactNode;
  className?: string;
}

const TITLE_CLASSES = {
  h2: 'text-lg font-bold text-[var(--color-text)] sm:text-xl',
  h3: 'text-base font-semibold text-[var(--color-text)]',
} as const;

/** Título y descripción de una sección de página, con acciones opcionales. */
export const SectionHeader: React.FC<SectionHeaderProps> = ({
  id,
  title,
  description,
  level: Heading = 'h2',
  actions,
  className = '',
}) => (
  <div className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${className}`}>
    <div className="max-w-3xl space-y-1">
      <Heading id={id} className={TITLE_CLASSES[Heading]}>
        {title}
      </Heading>
      {description && <p className="text-sm text-[var(--color-text-muted)]">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
