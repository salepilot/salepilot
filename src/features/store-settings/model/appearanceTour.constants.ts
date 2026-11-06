/** Destinos del recorrido (valores de `data-tour`). */
export const TOUR_TARGETS = {
  starter: 'starter',
  groupLook: 'group-look',
  groupSays: 'group-says',
  groupBuy: 'group-buy',
  preview: 'preview',
  save: 'save',
  publish: 'publish',
  ai: 'ai',
} as const;

/** Pasos del recorrido de ayuda del editor: `target` es el valor de `data-tour` del control que se resalta. */
export const APPEARANCE_TOUR_STEPS = [
  { id: 'starter', target: TOUR_TARGETS.starter, title: 'storeSettings.appearanceTour.starterTitle', body: 'storeSettings.appearanceTour.starterBody', optional: true },
  { id: 'look', target: TOUR_TARGETS.groupLook, title: 'storeSettings.appearanceTour.lookTitle', body: 'storeSettings.appearanceTour.lookBody' },
  { id: 'says', target: TOUR_TARGETS.groupSays, title: 'storeSettings.appearanceTour.saysTitle', body: 'storeSettings.appearanceTour.saysBody' },
  { id: 'buy', target: TOUR_TARGETS.groupBuy, title: 'storeSettings.appearanceTour.buyTitle', body: 'storeSettings.appearanceTour.buyBody' },
  { id: 'preview', target: TOUR_TARGETS.preview, title: 'storeSettings.appearanceTour.previewTitle', body: 'storeSettings.appearanceTour.previewBody' },
  { id: 'save', target: TOUR_TARGETS.save, title: 'storeSettings.appearanceTour.saveTitle', body: 'storeSettings.appearanceTour.saveBody' },
  { id: 'publish', target: TOUR_TARGETS.publish, title: 'storeSettings.appearanceTour.publishTitle', body: 'storeSettings.appearanceTour.publishBody' },
] as const;

/** Atributo con el que un control se anuncia como destino de un paso del recorrido. */
export const TOUR_TARGET_ATTR = 'data-tour';
export const tourTarget = (name: string): Record<typeof TOUR_TARGET_ATTR, string> => ({ [TOUR_TARGET_ATTR]: name });
