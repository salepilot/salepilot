/** Niveles y clases del título de EmptyState (identificadores de diseño, no texto visible). */
export const EMPTY_STATE_HEADING = {
  h1: 'h1',
  h2: 'h2',
  h3: 'h3',
} as const;

export type EmptyStateHeadingLevel = (typeof EMPTY_STATE_HEADING)[keyof typeof EMPTY_STATE_HEADING];

export const EMPTY_STATE_HEADING_CLASSES: Record<EmptyStateHeadingLevel, string> = {
  h1: 'text-2xl font-bold text-[var(--color-text)] mb-2 focus:outline-none',
  h2: 'text-lg font-semibold text-[var(--color-text)] mb-1 focus:outline-none',
  h3: 'text-base font-semibold text-[var(--color-text)] mb-1 focus:outline-none',
};

/** Un h1 de página vacía recibe foco programático (gestión de foco de la SPA). */
export const EMPTY_STATE_PAGE_TAB_INDEX = -1;
