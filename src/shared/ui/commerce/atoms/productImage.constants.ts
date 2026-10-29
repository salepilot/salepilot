/** Clases de proporción de la imagen de producto (identificadores de estilo, no texto). */
export const ASPECT_RATIO_CLASSES = {
  square: 'aspect-square',
  video: 'aspect-video',
  portrait: 'aspect-[3/4]',
  landscape: 'aspect-[4/3]',
  /** Sin proporción fija: el contenedor manda (miniaturas del carrito, avatares de producto). */
  free: '',
} as const;
