import React from 'react';
import { Inbox } from 'lucide-react';
import { Button } from '../atoms/Button';
import {
  EMPTY_STATE_HEADING,
  EMPTY_STATE_HEADING_CLASSES,
  EMPTY_STATE_PAGE_TAB_INDEX,
  type EmptyStateHeadingLevel,
} from './emptyState.constants';

export interface EmptyStateProps {
  title: string;
  description?: string | undefined;
  icon?: React.ReactNode | undefined;
  actionLabel?: string | undefined;
  /** Icono de la acción principal (la regla del proyecto no admite botones solo con texto). */
  actionIcon?: React.ReactNode | undefined;
  onAction?: (() => void) | undefined;
  className?: string | undefined;
  /** Nivel del título; `h1` cuando el estado vacío es toda la página. */
  headingLevel?: EmptyStateHeadingLevel | undefined;
  /** Permite mover el foco al título en una página vacía (el `h1` recibe `tabIndex=-1`). */
  headingRef?: React.Ref<HTMLHeadingElement> | undefined;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  actionLabel,
  actionIcon,
  onAction,
  className = '',
  headingLevel = EMPTY_STATE_HEADING.h3,
  headingRef,
}) => {
  const headingClassName = EMPTY_STATE_HEADING_CLASSES[headingLevel];

  const heading = React.createElement(
    headingLevel,
    {
      ref: headingRef,
      tabIndex: headingLevel === EMPTY_STATE_HEADING.h1 ? EMPTY_STATE_PAGE_TAB_INDEX : undefined,
      className: headingClassName,
    },
    title
  );

  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)] my-4 ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] flex items-center justify-center mb-3 shrink-0">
        {icon || <Inbox className="w-6 h-6" />}
      </div>
      {heading}
      {description && (
        <p className="text-sm text-[var(--color-text-muted)] max-w-sm mb-4">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionIcon}
          <span>{actionLabel}</span>
        </Button>
      )}
    </div>
  );
};
