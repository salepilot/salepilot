/** Anchos máximos del diálogo y posiciones del panel lateral (clases de diseño). */
export const DIALOG_MAX_WIDTH = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  full: 'max-w-4xl',
} as const;

export const SHEET_POSITION = {
  bottom: 'w-full max-w-lg mx-auto mt-auto mb-0 rounded-t-3xl rounded-b-none border-t border-[var(--color-border)] animate-slide-up',
  right: 'w-full max-w-sm ml-auto mr-0 h-full rounded-l-2xl rounded-r-none border-l border-[var(--color-border)] animate-slide-left',
} as const;
