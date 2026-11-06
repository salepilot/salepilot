/** Destinos del recorrido (valores de `data-tour`). */
export const TOUR_TARGETS = { starter: 'starter', tabs: 'tabs', preview: 'preview', save: 'save', publish: 'publish', ai: 'ai' } as const;

/** Pasos del recorrido de ayuda del editor: `target` es el valor de `data-tour` del control que se resalta. */
export const APPEARANCE_TOUR_STEPS = [
  { id: 'ai', target: TOUR_TARGETS.starter, title: 'storeSettings.appearanceTour.aiTitle', body: 'storeSettings.appearanceTour.aiBody' },
  { id: 'design', target: TOUR_TARGETS.tabs, title: 'storeSettings.appearanceTour.designTitle', body: 'storeSettings.appearanceTour.designBody' },
  { id: 'content', target: TOUR_TARGETS.tabs, title: 'storeSettings.appearanceTour.contentTitle', body: 'storeSettings.appearanceTour.contentBody' },
  { id: 'preview', target: TOUR_TARGETS.preview, title: 'storeSettings.appearanceTour.previewTitle', body: 'storeSettings.appearanceTour.previewBody' },
  { id: 'save', target: TOUR_TARGETS.save, title: 'storeSettings.appearanceTour.saveTitle', body: 'storeSettings.appearanceTour.saveBody' },
  { id: 'publish', target: TOUR_TARGETS.publish, title: 'storeSettings.appearanceTour.publishTitle', body: 'storeSettings.appearanceTour.publishBody' },
] as const;

/** Atributo con el que un control se anuncia como destino de un paso del recorrido. */
export const TOUR_TARGET_ATTR = 'data-tour';
export const tourTarget = (name: string): Record<typeof TOUR_TARGET_ATTR, string> => ({ [TOUR_TARGET_ATTR]: name });
