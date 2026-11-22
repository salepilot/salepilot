/** `min-w-0` y `overflow-hidden`: la tarjeta nunca desborda su celda de la rejilla (regla de tarjetas de métricas). */
export const STAT_CARD_BASE = 'min-w-0 rounded-2xl border border-[var(--color-border)] shadow-xs overflow-hidden';

export const STAT_CARD_SURFACES = {
  card: 'bg-[var(--color-surface-card)]',
  subtle: 'bg-[var(--color-surface-subtle)]',
  transparent: 'bg-transparent',
} as const;

export const STAT_CARD_LAYOUTS = {
  showcase:
    'group relative flex flex-col justify-between p-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md',
  inline: 'flex items-center justify-between gap-3 p-5',
  centered: 'p-5 text-center',
} as const;

export const STAT_CARD_ICON_LAYOUTS = {
  showcase: 'h-10 w-10 rounded-xl',
  inline: 'h-10 w-10 shrink-0 rounded-2xl sm:h-12 sm:w-12',
  centered: 'mx-auto mb-2 h-10 w-10 rounded-xl',
} as const;

export const STAT_CARD_TONES = {
  primary: {
    icon: 'bg-[var(--color-primary-light)] text-[var(--color-primary)]',
    value: 'text-[var(--color-primary)]',
  },
  success: {
    icon: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]',
    value: 'text-[var(--color-success-text)]',
  },
  warning: {
    icon: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
    value: 'text-[var(--color-warning-text)]',
  },
  info: {
    icon: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
    value: 'text-[var(--color-info-text)]',
  },
  neutral: {
    icon: 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]',
    value: 'text-[var(--color-text)]',
  },
} as const;

export const STAT_CARD_TREND_TONES = {
  good: 'text-[var(--color-success-text)]',
  bad: 'text-[var(--color-danger-text)]',
  neutral: 'text-[var(--color-text-muted)]',
} as const;

/**
 * Tamaños fluidos con `clamp()`: la cifra se reduce en pantallas estrechas sin romper la tarjeta.
 * El texto nunca lleva `nowrap`; si aún así no cabe, parte en varias líneas dentro del contenedor.
 */
export const STAT_CARD_VALUE_SIZES = {
  sm: 'text-[clamp(1.125rem,1.6vw,1.5rem)]',
  md: 'text-[clamp(1.375rem,2.4vw,2rem)]',
  lg: 'text-[clamp(1.75rem,3.2vw,2.75rem)]',
} as const;

export const STAT_CARD_DEFAULT_VALUE_SIZE = {
  showcase: 'md',
  inline: 'sm',
  centered: 'md',
} as const;

export const STAT_CARD_VALUE_TYPOGRAPHY = {
  showcase: 'font-black font-mono tabular-nums',
  inline: 'font-bold',
  centered: 'font-black font-mono tabular-nums',
} as const;
