import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Badge, EditorTaskPanel, Icon } from '@/shared/ui';
import { BOT_EDITOR_TASKS, type BotEditorTaskId } from '../../model/botEditorTasks.constants';
import { BOT_TOUR_TARGETS, botTourTarget } from '../../model/botEditorTour.constants';

interface BotEditorPanelProps {
  isDesktop: boolean;
  readOnly: boolean;
  /** Hay un aviso de formulario inválido y errores vigentes. */
  showInvalidNotice: boolean;
  errorNotice: React.ReactNode;
  openTask: BotEditorTaskId | null;
  tasksWithErrors: ReadonlySet<BotEditorTaskId>;
  renderSection: (task: BotEditorTaskId) => React.ReactNode;
  onSelectTask: (task: BotEditorTaskId | null) => void;
  onPreview: () => void;
}

/** Panel izquierdo del editor del bot: lista de tareas o la tarea abierta. */
export const BotEditorPanel: React.FC<BotEditorPanelProps> = ({
  isDesktop,
  readOnly,
  showInvalidNotice,
  errorNotice,
  openTask,
  tasksWithErrors,
  renderSection,
  onSelectTask,
  onPreview,
}) => {
  const { t } = useTranslation();
  const openDefinition = BOT_EDITOR_TASKS.find((task) => task.id === openTask);
  return (
    <div className="space-y-4 p-4 sm:p-6">
      {readOnly && (
        <p role="status" className="flex items-center gap-2.5 rounded-xl bg-[var(--color-primary-light)] p-3 text-xs text-[var(--color-text)]">
          <Icon name="UserCheck" size={16} className="shrink-0 text-[var(--color-primary)]" />
          <span>{t('botEditor.readOnly')}</span>
        </p>
      )}
      {showInvalidNotice && (
        <p role="alert" className="rounded-xl border border-[var(--color-danger-text)]/20 bg-[var(--color-danger-bg)] p-3 text-xs font-medium text-[var(--color-danger-text)]">
          {t('botEditor.invalid')}
        </p>
      )}
      {errorNotice}
      {openDefinition ? (
        <EditorTaskPanel
          taskId={openDefinition.id}
          title={t(openDefinition.title)}
          hint={t(openDefinition.hint)}
          backLabel={t('botEditor.backToTasks')}
          doneLabel={t('botEditor.done')}
          previewLabel={t('botEditor.previewOpen')}
          headingLevel="h2"
          onClose={() => onSelectTask(null)}
          {...(!isDesktop ? { onPreview } : {})}
        >
          {renderSection(openDefinition.id)}
        </EditorTaskPanel>
      ) : (
        <section aria-labelledby="bot-editor-tasks" className="space-y-2" {...botTourTarget(BOT_TOUR_TARGETS.tasks)}>
          <h2 id="bot-editor-tasks" className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            {t('botEditor.tasksTitle')}
          </h2>
          <ul className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            {BOT_EDITOR_TASKS.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  onClick={() => onSelectTask(task.id)}
                  className="flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[var(--color-surface-subtle)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-primary)]"
                >
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-text)]">
                    <Icon name={task.icon} size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[var(--color-text)]">{t(task.title)}</span>
                    <span className="block truncate text-xs text-[var(--color-text-muted)]">{t(task.hint)}</span>
                  </span>
                  {tasksWithErrors.has(task.id) && <Badge variant="danger">{t('botEditor.hasErrors')}</Badge>}
                  <Icon name="ChevronRight" size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
