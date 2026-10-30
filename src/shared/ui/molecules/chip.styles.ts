/** Clases de Chip (valores de tema, no texto visible). */
export const CHIP_DISPLAY_NAME = 'Chip';

export const CHIP_BASE =
  'inline-flex min-h-11 shrink-0 items-center gap-1.5 border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50';

export const CHIP_SHAPES = {
  rounded: 'rounded-lg',
  pill: 'rounded-full px-3 text-sm font-normal',
} as const;

export const CHIP_TONES = {
  idle: 'border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]',
  pressed: 'border-transparent bg-[var(--color-primary)] text-[var(--color-primary-contrast)]',
  outline: 'border-[var(--color-primary)] bg-[var(--color-surface)] text-[var(--color-primary)] hover:bg-[var(--color-primary-light)]',
} as const;
