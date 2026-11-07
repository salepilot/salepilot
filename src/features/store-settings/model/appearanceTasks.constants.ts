import type { TranslationKey } from '@/shared/i18n';
import type { IconName } from '@/shared/ui';
import { TOUR_TARGETS } from './appearanceTour.constants';

/** Parámetro de la dirección con la tarea abierta: lo que sobrevive a la recarga va en la URL. */
export const TASK_PARAM = 'task';

/** Tareas del editor agrupadas por objetivo: cada una se abre en un panel enfocado. */
export const TASK_GROUPS = [
  {
    id: 'look',
    tour: TOUR_TARGETS.groupLook,
    title: 'storeSettings.appearanceTasks.groupLook',
    tasks: [
      { id: 'template', icon: 'LayoutTemplate', title: 'storeSettings.appearanceTemplate.legend', hint: 'storeSettings.appearanceTasks.templateHint' },
      { id: 'colors', icon: 'Palette', title: 'storeSettings.appearanceColors.title', hint: 'storeSettings.appearanceTasks.colorsHint' },
      { id: 'type', icon: 'Type', title: 'storeSettings.appearanceTasks.typeTitle', hint: 'storeSettings.appearanceTasks.typeHint' },
      { id: 'logo', icon: 'Image', title: 'storeSettings.appearanceImages.logo', hint: 'storeSettings.appearanceTasks.logoHint' },
    ],
  },
  {
    id: 'says',
    tour: TOUR_TARGETS.groupSays,
    title: 'storeSettings.appearanceTasks.groupSays',
    tasks: [
      { id: 'home', icon: 'House', title: 'storeSettings.appearanceTasks.homeTitle', hint: 'storeSettings.appearanceTasks.homeHint' },
      { id: 'announcement', icon: 'Megaphone', title: 'storeSettings.appearanceTasks.announcementTitle', hint: 'storeSettings.appearanceTasks.announcementHint' },
      { id: 'sections', icon: 'LayoutList', title: 'storeSettings.appearanceTasks.sectionsTitle', hint: 'storeSettings.appearanceTasks.sectionsHint' },
    ],
  },
  {
    id: 'buy',
    tour: TOUR_TARGETS.groupBuy,
    title: 'storeSettings.appearanceTasks.groupBuy',
    tasks: [
      { id: 'product', icon: 'Package', title: 'storeSettings.appearanceTasks.productTitle', hint: 'storeSettings.appearanceTasks.productHint' },
      { id: 'purchase', icon: 'ShoppingBag', title: 'storeSettings.appearanceTasks.purchaseTitle', hint: 'storeSettings.appearanceTasks.purchaseHint' },
    ],
  },
] as const satisfies readonly {
  id: string;
  tour: string;
  title: string;
  tasks: readonly { id: string; icon: IconName; title: string; hint: string }[];
}[];

export type TaskId = (typeof TASK_GROUPS)[number]['tasks'][number]['id'];

export interface TaskDefinition {
  id: TaskId;
  icon: IconName;
  title: TranslationKey;
  hint: TranslationKey;
}

export const ALL_TASKS: readonly TaskDefinition[] = TASK_GROUPS.flatMap((group): readonly TaskDefinition[] => group.tasks);

export const parseTask = (value: string | null): TaskId | null => ALL_TASKS.find((task) => task.id === value)?.id ?? null;
