import type { esCO } from './locales/es-CO';

type Leaves<T, D extends number = 4> = [D] extends [never]
  ? never
  : T extends object
    ? { [K in keyof T]-?: K extends string ? `${K}.${Leaves<T[K], [never, 0, 1, 2, 3][D]>}` : never }[keyof T]
    : '';

type CleanLeaves<T> = T extends `${infer Head}.` ? Head : T;

/** Clave tipada del catálogo es-CO: una clave inexistente falla en el typecheck. */
export type TranslationKey = CleanLeaves<Leaves<typeof esCO>>;
