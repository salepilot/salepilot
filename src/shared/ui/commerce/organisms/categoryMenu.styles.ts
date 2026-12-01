export const CATEGORY_NAV_CLASSES = {
  horizontal:
    'flex items-center gap-6 overflow-x-auto pb-4 scrollbar-hide snap-rail border-b border-[var(--color-border-subtle)]',
  vertical: 'flex flex-col items-stretch gap-1',
} as const;

export const CATEGORY_ITEM_BASE_CLASSES = {
  horizontal: 'inline-flex min-h-11 items-center whitespace-nowrap border-b-2 pb-2 text-sm font-medium no-underline transition-colors',
  vertical:
    'flex no-underline min-h-11 w-full items-center rounded-lg px-3 py-2.5 text-left text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]',
} as const;

export const CATEGORY_ITEM_STATE_CLASSES = {
  horizontalActive: 'border-[var(--primary-color)] text-[var(--primary-color)]',
  horizontalIdle: 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
  verticalActive: 'bg-[var(--color-primary-light)] text-[var(--primary-color)]',
  verticalIdle:
    'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]',
} as const;
