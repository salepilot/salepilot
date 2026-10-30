/** Clases del átomo TextLink (valores de tema, no texto visible). */
export const EXTERNAL_LINK_TARGET = '_blank';
export const EXTERNAL_LINK_REL = 'noopener noreferrer';

export const TEXT_LINK_BASE =
  'rounded-sm font-medium underline decoration-1 underline-offset-4 transition-colors duration-150 hover:decoration-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2';

export const TEXT_LINK_TONES = {
  primary: 'text-[var(--color-primary)] hover:text-[var(--color-primary-hover)]',
  inherit: 'text-current hover:opacity-80',
} as const;

export const TEXT_LINK_STANDALONE = 'inline-flex min-h-11 items-center';
