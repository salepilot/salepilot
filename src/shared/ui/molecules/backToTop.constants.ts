/** Desplazamiento (px) desde el que aparece el botón «Volver arriba»: unas dos pantallas en móvil. */
export const BACK_TO_TOP_THRESHOLD_PX = 640;

/** Consulta de movimiento reducido (identificador de plataforma, no texto visible). */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Atributo que hace enfocable un título (identificador, no texto visible). */
export const TABINDEX_ATTRIBUTE = 'tabindex';

export const BACK_TO_TOP_PLACEMENT = {
  fixed: 'fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[var(--z-sticky)]',
  static: 'relative',
} as const;

export const BACK_TO_TOP_VISIBILITY = {
  shown: 'visible opacity-100 translate-y-0',
  hidden: 'invisible opacity-0 translate-y-2',
} as const;
