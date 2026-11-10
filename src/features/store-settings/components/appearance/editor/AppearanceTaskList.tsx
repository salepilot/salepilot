import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Badge, Button, Icon } from '@/shared/ui';
import { tourTarget } from '../../../model/appearanceTour.constants';
import { TASK_GROUPS, type TaskId } from '../../../model/appearanceTasks.constants';

/** Guardar y publicar ya resueltos desde la página: son dos pasos distintos. */
export interface AppearancePublishControls {
  isDirty: boolean;
  hasUnpublished: boolean;
  isSaving: boolean;
  isPublishing: boolean;
  onSave: () => void;
  onPublish: () => void;
}

export interface AppearanceTaskState {
  /** Línea de resumen de lo que hay hoy (valor actual). */
  summary: React.ReactNode;
  hasErrors: boolean;
  visited: boolean;
}

interface AppearanceTaskListProps {
  states: Readonly<Record<TaskId, AppearanceTaskState>>;
  onOpen: (task: TaskId) => void;
  canEdit: boolean;
  publish: AppearancePublishControls;
  /** Banda de ideas con IA (solo mientras el borrador sigue como se abrió). */
  starter?: React.ReactNode;
}

/**
 * Lista de tareas por objetivo («Cómo se ve», «Qué dice», «Cómo se compra»). Cada fila resume lo que hay hoy y abre un
 * panel enfocado. Al final, la publicación explica que guardar el borrador y publicar son dos pasos distintos.
 */
export const AppearanceTaskList: React.FC<AppearanceTaskListProps> = ({ states, onOpen, canEdit, publish, starter }) => {
  const { t } = useTranslation();
  return (
    <div className="space-y-5">
      {starter}

      <div className="space-y-5">
        {TASK_GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`appearance-group-${group.id}`} className="space-y-2">
            <div {...tourTarget(group.tour)} className="py-0.5">
              <h3 id={`appearance-group-${group.id}`} className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                {t(group.title)}
              </h3>
            </div>
            <ul className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              {group.tasks.map((task) => {
                const state = states[task.id];
                return (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(task.id)}
                      className="flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[var(--color-surface-subtle)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-primary)]"
                    >
                      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-text)]">
                        <Icon name={task.icon} size={18} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-[var(--color-text)]">{t(task.title)}</span>
                        <span className="flex min-w-0 items-center gap-2 text-xs text-[var(--color-text-muted)]">{state.summary}</span>
                      </span>
                      {state.hasErrors ? (
                        <Badge variant="danger">{t('storeSettings.appearanceTasks.hasErrors')}</Badge>
                      ) : state.visited ? (
                        <>
                          <Icon name="Check" size={16} aria-hidden="true" />
                          <span className="sr-only">{t('storeSettings.appearanceTasks.visited')}</span>
                        </>
                      ) : null}
                      <Icon name="ChevronRight" size={16} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <section aria-labelledby="appearance-publication" className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <h3 id="appearance-publication" className="text-sm font-bold text-[var(--color-text)]">
          {t('storeSettings.appearanceTasks.publicationTitle')}
        </h3>
        <ol className="space-y-2 text-sm text-[var(--color-text-muted)]">
          <li>
            <span className="font-semibold text-[var(--color-text)]">{t('storeSettings.appearanceTasks.publishSaveTitle')}</span>{' '}
            {t('storeSettings.appearanceTasks.publishSaveBody')}
          </li>
          <li>
            <span className="font-semibold text-[var(--color-text)]">{t('storeSettings.appearanceTasks.publishLiveTitle')}</span>{' '}
            {t('storeSettings.appearanceTasks.publishLiveBody')}
          </li>
        </ol>
        <p role="status" className="text-sm font-medium text-[var(--color-text)]">
          {t(
            publish.isDirty
              ? 'storeSettings.appearanceTasks.stateDirty'
              : publish.hasUnpublished
                ? 'storeSettings.appearanceTasks.statePending'
                : 'storeSettings.appearanceTasks.stateLive',
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={publish.isDirty ? 'primary' : 'outline'} isLoading={publish.isSaving} disabled={!canEdit || !publish.isDirty} onClick={publish.onSave}>
            <Icon name="Save" size={14} />
            <span>{t('storeSettings.appearanceEditor.saveDraft')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={!publish.isDirty && publish.hasUnpublished ? 'primary' : 'outline'}
            isLoading={publish.isPublishing}
            disabled={!canEdit || publish.isDirty || !publish.hasUnpublished}
            onClick={publish.onPublish}
          >
            <Icon name="Upload" size={14} />
            <span>{t('storeSettings.appearance.publish')}</span>
          </Button>
        </div>
      </section>
    </div>
  );
};
