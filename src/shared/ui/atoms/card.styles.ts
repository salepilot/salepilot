/** Clases de Card, CardButton e IconTile (valores de tema, no texto visible). */
export const CARD_BASE =
  'bg-[var(--color-surface-card)] p-4 sm:p-6 rounded-2xl border border-[var(--color-border)] shadow-sm transition-all duration-200';

export const CARD_BUTTON_INTERACTION =
  'block w-full min-h-11 cursor-pointer text-left hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

export const CARD_BUTTON_PRESSED = 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]';

export const ICON_TILE_BASE = 'flex shrink-0 items-center justify-center';

export const ICON_TILE_SIZES = {
  sm: { box: 'h-9 w-9 rounded-lg', icon: 16 },
  md: { box: 'h-10 w-10 rounded-xl', icon: 20 },
  lg: { box: 'h-11 w-11 rounded-xl', icon: 20 },
} as const;

export const ICON_TILE_TONES = {
  primary: 'bg-[var(--color-primary-light)] text-[var(--color-primary)]',
  neutral: 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]',
} as const;

export const CARD_BUTTON_DISPLAY_NAME = 'CardButton';

export const COLOR_INPUT_DISPLAY_NAME = 'ColorInput';

export const COLOR_INPUT_CLASSES =
  'h-11 w-12 cursor-pointer rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50';
