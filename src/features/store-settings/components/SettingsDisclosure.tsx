import React, { useId } from 'react';
import { Icon } from '@/shared/ui';

const HEADING_TAGS = { 2: 'h2', 3: 'h3' } as const;

interface SettingsDisclosureProps {
  title: string;
  /** Valor vigente a la vista aunque la fila esté cerrada (nombre, color, valores). */
  summary: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  /** Marca la fila cuando hay errores dentro; `errorLabel` lo anuncia a lectores de pantalla. */
  hasErrors?: boolean;
  errorLabel?: string;
  /** Nivel del título: 2 bajo el `h1` de la pantalla, 3 dentro de otra sección. */
  headingLevel?: 2 | 3;
  children: React.ReactNode;
}

/**
 * Fila plegable de «Mi tienda» y del editor de apariencia: título y valor actual siempre visibles,
 * controles solo al abrir. Se usa con una sola fila abierta a la vez para que la pantalla no crezca.
 * El panel se oculta con `hidden` (no se desmonta) para no perder lo escrito ni el foco de los campos.
 * Local a la feature; si otra feature la necesita pasa a `shared/ui` y al catálogo `/ui`.
 */
export const SettingsDisclosure: React.FC<SettingsDisclosureProps> = ({
  title,
  summary,
  isOpen,
  onToggle,
  hasErrors = false,
  errorLabel,
  headingLevel = 3,
  children,
}) => {
  const panelId = useId();
  const Heading = HEADING_TAGS[headingLevel];

  return (
    <div className="border-b border-[var(--color-border-subtle)] last:border-b-0">
      <Heading className="m-0">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex min-h-11 w-full items-center gap-3 rounded-lg py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        >
          <span className="text-sm font-bold text-[var(--color-text)]">{title}</span>
          {hasErrors && (
            <>
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-danger)]" />
              {errorLabel && <span className="sr-only">{errorLabel}</span>}
            </>
          )}
          <span className="ml-auto flex min-w-0 items-center gap-2 text-sm font-normal text-[var(--color-text-muted)]">{summary}</span>
          <Icon name="ChevronDown" size={16} className={`shrink-0 text-[var(--color-text-subtle)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </Heading>
      <div id={panelId} hidden={!isOpen} className="space-y-4 pb-4">
        {children}
      </div>
    </div>
  );
};
