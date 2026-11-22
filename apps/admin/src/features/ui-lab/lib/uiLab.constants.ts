/** Anchos del banco de pruebas: los 6 de la regla de verificación del repo (360 a 1536 px). */
export const BENCH_WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
export type BenchWidth = (typeof BENCH_WIDTHS)[number];
export const WIDTH_FREE = 'free';

export const LAYERS = ['atom', 'molecule', 'organism'] as const;
export type Layer = (typeof LAYERS)[number];
export const LAYER_ALL = 'all';

/** Parámetros de la URL: lo que se comparte o debe sobrevivir a la recarga (`?ancho=`, `?capa=`, `?deshabilitado=`). */
export const PARAM_WIDTH = 'ancho';
export const PARAM_LAYER = 'capa';
export const PARAM_DISABLED = 'deshabilitado';
export const PARAM_TRUE = '1';

/** Nombres de propiedades y valores de los componentes (identificadores de código, no texto de la interfaz). */
export const PROP_LABELS = {
  radio: 'semantics="radio"',
  pressed: 'semantics="pressed" fill',
  dismissible: 'dismissible',
  blocking: 'dismissible={false}',
} as const;
