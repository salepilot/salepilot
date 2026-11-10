import type { TranslationKey } from '@/shared/i18n';

/** Destinos del recorrido (valores de `data-tour`). */
export const BOT_TOUR_TARGETS = {
  tasks: 'tasks',
  preview: 'preview',
  ai: 'ai',
  save: 'save',
  publish: 'publish',
} as const;

/** Atributo con el que un control se anuncia como destino de un paso del recorrido. */
export const BOT_TOUR_TARGET_ATTR = 'data-tour';
export const botTourTarget = (name: string): Record<typeof BOT_TOUR_TARGET_ATTR, string> => ({ [BOT_TOUR_TARGET_ATTR]: name });

interface BotTourStep {
  id: string;
  target: string;
  title: TranslationKey;
  body: TranslationKey;
  /** Se omite si su control no está en pantalla (p. ej. sugerencias con IA sin permiso de edición). */
  optional?: boolean;
}

/** Pasos del recorrido de ayuda del editor del bot. */
export const BOT_TOUR_STEPS: readonly BotTourStep[] = [
  { id: 'tasks', target: BOT_TOUR_TARGETS.tasks, title: 'botEditor.tour.tasksTitle', body: 'botEditor.tour.tasksBody' },
  { id: 'preview', target: BOT_TOUR_TARGETS.preview, title: 'botEditor.tour.previewTitle', body: 'botEditor.tour.previewBody' },
  { id: 'ai', target: BOT_TOUR_TARGETS.ai, title: 'botEditor.tour.aiTitle', body: 'botEditor.tour.aiBody', optional: true },
  { id: 'save', target: BOT_TOUR_TARGETS.save, title: 'botEditor.tour.saveTitle', body: 'botEditor.tour.saveBody' },
  { id: 'publish', target: BOT_TOUR_TARGETS.publish, title: 'botEditor.tour.publishTitle', body: 'botEditor.tour.publishBody' },
];
