import React, { useEffect, useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Icon, IconButton } from '@/shared/ui';
import { ALL_TASKS, type TaskId } from '../../../model/appearanceTasks.constants';

interface AppearanceTaskPanelProps {
  task: TaskId;
  onClose: () => void;
  children: React.ReactNode;
  /** Solo por debajo de lg: abre la hoja con la vista previa (en escritorio ya está al lado). */
  onPreview?: () => void;
}

/**
 * Panel enfocado de UNA tarea: ancho cómodo, retorno claro a la lista y «Listo» siempre a la vista. La vista previa en
 * vivo queda al lado, así que cada cambio se ve al instante. Nada viaja al servidor hasta pulsar «Guardar».
 */
export const AppearanceTaskPanel: React.FC<AppearanceTaskPanelProps> = ({ task, onClose, children, onPreview }) => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const definition = ALL_TASKS.find((item) => item.id === task);

  useEffect(() => {
    headingRef.current?.focus();
  }, [task]);

  if (!definition) return null;

  return (
    <section aria-labelledby="appearance-task-title" className="flex min-h-full flex-col">
      <div className="flex items-start gap-2">
        <IconButton size="sm" variant="ghost" aria-label={t('storeSettings.appearanceTasks.backToTasks')} onClick={onClose} icon={<Icon name="ArrowLeft" size={16} />} />
        <div className="min-w-0 space-y-1 pt-1">
          <h3 id="appearance-task-title" ref={headingRef} tabIndex={-1} className="text-lg font-bold text-[var(--color-text)] outline-none">
            {t(definition.title)}
          </h3>
          <p className="text-sm text-[var(--color-text-muted)]">{t(definition.hint)}</p>
        </div>
      </div>
      <div className="@container flex-1 space-y-4 py-4">{children}</div>
      <div className="sticky bottom-0 -mx-4 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 sm:-mx-6 sm:px-6">
        <div className="flex gap-2">
          {onPreview && (
            <Button type="button" variant="outline" className="flex-1" onClick={onPreview}>
              <Icon name="Eye" size={16} />
              <span>{t('storeSettings.appearanceEditor.previewOpen')}</span>
            </Button>
          )}
          <Button type="button" variant="primary" className="flex-1" onClick={onClose}>
            <Icon name="Check" size={16} />
            <span>{t('storeSettings.appearanceTasks.done')}</span>
          </Button>
        </div>
      </div>
    </section>
  );
};
