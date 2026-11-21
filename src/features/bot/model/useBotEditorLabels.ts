import { useMemo } from 'react';
import { useTranslation } from '@/shared/i18n';
import type { DraftVersionsLabels, EditorTourLabels } from '@/shared/ui';
import { BOT_TOUR_STEPS } from './botEditorTour.constants';

/** Textos del recorrido guiado y del historial de versiones del editor del bot (desde el catálogo i18n). */
export function useBotEditorLabels() {
  const { t } = useTranslation();
  const tourLabels = useMemo<EditorTourLabels>(
    () => ({
      progress: (current, total) => t('botEditor.tour.progress', { current, total }),
      skip: t('botEditor.tour.skip'),
      previous: t('botEditor.tour.previous'),
      next: t('botEditor.tour.next'),
      finish: t('botEditor.tour.finish'),
    }),
    [t],
  );
  const tourSteps = useMemo(() => BOT_TOUR_STEPS.map((step) => ({ ...step, title: t(step.title), body: t(step.body) })), [t]);
  const versionLabels = useMemo<DraftVersionsLabels>(
    () => ({
      title: t('botEditor.versions.title'),
      description: t('botEditor.versions.description'),
      offline: t('botEditor.versions.offline'),
      loading: t('botEditor.versions.loading'),
      errorTitle: t('botEditor.versions.errorTitle'),
      errorMessage: t('botEditor.versions.errorMessage'),
      emptyTitle: t('botEditor.versions.emptyTitle'),
      emptyMessage: t('botEditor.versions.emptyMessage'),
      current: t('botEditor.versions.current'),
      publishedBy: (name) => t('botEditor.versions.publishedBy', { name }),
      restoreFrom: (date) => t('botEditor.versions.restoreFrom', { date }),
      confirmTitle: t('botEditor.versions.confirmTitle'),
      confirmMessage: (date) => t('botEditor.versions.confirmMessage', { date }),
      confirmAction: t('botEditor.versions.confirmAction'),
      cancel: t('botEditor.versions.cancel'),
      restoreError: t('botEditor.versions.restoreError'),
      restoreConflictMessage: t('botEditor.versions.restoreConflictMessage'),
      restoreNotFoundMessage: t('botEditor.versions.restoreNotFoundMessage'),
      restoreErrorMessage: t('botEditor.versions.restoreErrorMessage'),
    }),
    [t],
  );
  return { tourLabels, tourSteps, versionLabels };
}
