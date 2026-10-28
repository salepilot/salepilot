/** Clases de tono compartidas por las tarjetas del panel. */
export const TONE_CLASS = {
  good: 'text-[var(--color-success-text)]',
  bad: 'text-[var(--color-danger-text)]',
  neutral: 'text-[var(--color-text-muted)]',
} as const;

export const SUCCESS_ICON_CLASS = 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]';

/** Tono de una variación: bueno, malo o neutro. */
export const toneClass = (isGood: boolean, isBad: boolean): string =>
  isGood ? TONE_CLASS.good : isBad ? TONE_CLASS.bad : TONE_CLASS.neutral;
