import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { EditorTaskPanel } from '@/shared/ui';
import { ALL_TASKS, type TaskId } from '../../../model/appearanceTasks.constants';

interface AppearanceTaskPanelProps {
  task: TaskId;
  onClose: () => void;
  children: React.ReactNode;
  /** Solo por debajo de lg: abre la hoja con la vista previa (en escritorio ya está al lado). */
  onPreview?: () => void;
}

/** Panel enfocado de UNA tarea de la apariencia: delega en el patrón P11 compartido. */
export const AppearanceTaskPanel: React.FC<AppearanceTaskPanelProps> = ({ task, onClose, children, onPreview }) => {
  const { t } = useTranslation();
  const definition = ALL_TASKS.find((item) => item.id === task);
  if (!definition) return null;

  return (
    <EditorTaskPanel
      taskId={task}
      title={t(definition.title)}
      hint={t(definition.hint)}
      backLabel={t('storeSettings.appearanceTasks.backToTasks')}
      doneLabel={t('storeSettings.appearanceTasks.done')}
      previewLabel={t('storeSettings.appearanceEditor.previewOpen')}
      onClose={onClose}
      {...(onPreview ? { onPreview } : {})}
    >
      {children}
    </EditorTaskPanel>
  );
};
