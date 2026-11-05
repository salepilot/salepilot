/** Clases de SegmentedControl y ListRowButton (valores de tema, no texto visible). */
export const SEGMENT_DISPLAY_NAME = 'SegmentedControl';

export const SEGMENT_GROUP =
  'gap-1 overflow-x-auto scrollbar-thin rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-1';

export const SEGMENT_BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

export const SEGMENT_SELECTED = 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-sm';

export const SEGMENT_UNSELECTED = 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]';

export const LIST_ROW_DISPLAY_NAME = 'ListRowButton';

export const LIST_ROW_BASE =
  'group block w-full min-h-11 text-left border-l-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)]';

export const LIST_ROW_ACTIVE = 'bg-[var(--color-primary-light)] border-[var(--color-primary)]';

export const LIST_ROW_IDLE = 'border-transparent hover:bg-[var(--color-surface-subtle)]';
