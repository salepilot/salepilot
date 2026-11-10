import { CONTRAST_TEXT_LIGHT, MIN_TEXT_CONTRAST, MIN_UI_CONTRAST, STORE_SURFACE_COLOR } from './appearance.constants';
import { contrastRatio, mixColors, readableTextOn } from './color';

const HOVER_DARKEN = 0.12;
const LIGHT_TINT = 0.9;
const BLACK = '#000000';
/** La búsqueda llega hasta negro: cualquier color claro tiene una variante accesible que ofrecer. */
const ADJUST_STEP = 0.01;
const ADJUST_MAX_STEPS = 100;

export interface PrimaryPalette {
  base: string;
  hover: string;
  light: string;
  contrast: string;
}

/** Variantes derivadas del primario: nunca las elige el negocio, para que el contraste dependa de un solo valor. */
export const derivePrimaryPalette = (primary: string): PrimaryPalette => ({
  base: primary,
  hover: mixColors(primary, BLACK, HOVER_DARKEN),
  light: mixColors(primary, CONTRAST_TEXT_LIGHT, LIGHT_TINT),
  contrast: readableTextOn(primary),
});

/**
 * El primario se usa como relleno (con texto encima), como texto o enlace sobre la superficie y como texto
 * sobre su propio tinte claro. AA exige 4,5:1 en cada uso.
 */
export const isAccessiblePrimary = (primary: string): boolean => {
  const { light, contrast } = derivePrimaryPalette(primary);
  return (
    contrastRatio(primary, contrast) >= MIN_TEXT_CONTRAST &&
    contrastRatio(primary, STORE_SURFACE_COLOR) >= MIN_TEXT_CONTRAST &&
    contrastRatio(primary, light) >= MIN_TEXT_CONTRAST
  );
};

/** El acento solo se usa como relleno de insignias y acciones secundarias, con texto automático encima. */
export const isAccessibleAccent = (accent: string): boolean =>
  contrastRatio(accent, readableTextOn(accent)) >= MIN_TEXT_CONTRAST &&
  contrastRatio(accent, STORE_SURFACE_COLOR) >= MIN_UI_CONTRAST;

/**
 * Oscurece el color hasta que cumpla AA y devuelve la primera variante válida, para ofrecérsela a la persona
 * en lugar de solo rechazar su elección. `null` si no hay forma de lograrlo.
 */
export const suggestAccessiblePrimary = (primary: string): string | null => {
  let candidate = primary;
  for (let step = 0; step <= ADJUST_MAX_STEPS; step += 1) {
    if (isAccessiblePrimary(candidate)) return candidate;
    candidate = mixColors(candidate, BLACK, ADJUST_STEP);
  }
  return null;
};
