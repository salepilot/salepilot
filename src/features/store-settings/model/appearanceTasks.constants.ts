import type { TranslationKey } from '@/shared/i18n';
import { storePath } from '@/shared/navigation';
import { PREVIEW_CATEGORY_SLUG_PREFIX, PREVIEW_NOT_FOUND_PATH, PREVIEW_PRODUCT_SLUG_PREFIX } from '@/shared/storefront-theme';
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
      { id: 'collection', icon: 'LayoutGrid', title: 'storeSettings.appearanceTasks.collectionTitle', hint: 'storeSettings.appearanceTasks.collectionHint' },
      { id: 'search', icon: 'Search', title: 'storeSettings.appearanceTasks.searchTitle', hint: 'storeSettings.appearanceTasks.searchHint' },
      { id: 'cart', icon: 'ShoppingCart', title: 'storeSettings.appearanceTasks.cartTitle', hint: 'storeSettings.appearanceTasks.cartHint' },
      { id: 'not_found', icon: 'FileQuestionMark', title: 'storeSettings.appearanceTasks.notFoundTitle', hint: 'storeSettings.appearanceTasks.notFoundHint' },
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

/**
 * Página que la vista previa abre al abrir la tarea: así la persona ve lo que edita sin navegar a mano. Las
 * tareas que afectan a toda la tienda (colores, tipografía…) no están aquí y dejan la vista previa donde esté.
 * Categoría y ficha usan el catálogo de ejemplo de la vista previa.
 */
export const TASK_PREVIEW_PATH: Readonly<Partial<Record<TaskId, string>>> = {
  home: storePath.home(),
  sections: storePath.home(),
  announcement: storePath.home(),
  product: storePath.product(`${PREVIEW_PRODUCT_SLUG_PREFIX}1`),
  collection: storePath.category(`${PREVIEW_CATEGORY_SLUG_PREFIX}1`),
  search: storePath.search(),
  cart: storePath.cart(),
  not_found: PREVIEW_NOT_FOUND_PATH,
};
