import React, { useEffect, useRef } from 'react';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../molecules/IconButton';

export interface EditorTaskPanelProps {
  /** Identifica la tarea abierta: al cambiar, el foco va al título. */
  taskId: string;
  title: string;
  hint: string;
  backLabel: string;
  doneLabel: string;
  previewLabel: string;
  /** Nivel del título según el contexto de la pantalla (por defecto h3). */
  headingLevel?: 'h2' | 'h3';
  onClose: () => void;
  /** Solo por debajo de lg: abre la hoja con la vista previa (en escritorio ya está al lado). */
  onPreview?: () => void;
  children: React.ReactNode;
}

/**
 * Patrón P11: panel enfocado de UNA tarea con retorno claro a la lista y «Listo» siempre a la vista. La vista
 * previa queda al lado, así que cada cambio se ve al instante. Nada viaja al servidor hasta guardar el borrador.
 */
export const EditorTaskPanel: React.FC<EditorTaskPanelProps> = ({
  taskId,
  title,
  hint,
  backLabel,
  doneLabel,
  previewLabel,
  headingLevel: Heading = 'h3',
  onClose,
  onPreview,
  children,
}) => {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleId = `editor-task-${taskId}`;

  useEffect(() => {
    headingRef.current?.focus();
  }, [taskId]);

  return (
    <section aria-labelledby={titleId} className="flex min-h-full flex-col">
      <div className="flex items-start gap-2">
        <IconButton size="sm" variant="ghost" aria-label={backLabel} onClick={onClose} icon={<Icon name="ArrowLeft" size={16} />} />
        <div className="min-w-0 space-y-1 pt-1">
          <Heading id={titleId} ref={headingRef} tabIndex={-1} className="text-lg font-bold text-[var(--color-text)] outline-none">
            {title}
          </Heading>
          <p className="text-sm text-[var(--color-text-muted)]">{hint}</p>
        </div>
      </div>
      <div className="@container flex-1 space-y-4 py-4">{children}</div>
      <div className="sticky bottom-0 -mx-4 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 sm:-mx-6 sm:px-6">
        <div className="flex gap-2">
          {onPreview && (
            <Button type="button" variant="outline" className="flex-1" onClick={onPreview}>
              <Icon name="Eye" size={16} />
              <span>{previewLabel}</span>
            </Button>
          )}
          <Button type="button" variant="primary" className="flex-1" onClick={onClose}>
            <Icon name="Check" size={16} />
            <span>{doneLabel}</span>
          </Button>
        </div>
      </div>
    </section>
  );
};
