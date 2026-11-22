/** Anchos máximos del diálogo (clases de diseño). */
export const DIALOG_MAX_WIDTH = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  full: 'max-w-4xl',
} as const;

export type DialogMaxWidth = keyof typeof DIALOG_MAX_WIDTH;

/** Marca de jsdom para métodos sin implementar: entonces se abre o cierra con el atributo `open`. */
export const NOT_IMPLEMENTED_MARK = 'Not implemented';
