import { DARK_TEXT, LIGHT_TEXT, MIN_CONTRAST, type PALETTE_KEYS } from './design.constants';

const HEX = /^#[0-9a-fA-F]{6}$/;

export const isHexColor = (value: string): boolean => HEX.test(value);

const channel = (value: number): number => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

const luminanceOf = (hex: string): number =>
  0.2126 * channel(Number.parseInt(hex.slice(1, 3), 16)) + 0.7152 * channel(Number.parseInt(hex.slice(3, 5), 16)) + 0.0722 * channel(Number.parseInt(hex.slice(5, 7), 16));

export const contrastRatio = (a: string, b: string): number => {
  const [light, dark] = [luminanceOf(a), luminanceOf(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
};

/** Texto con el que se usa cada color: el amarillo de «aviso» va con texto oscuro; los demás con blanco (espejo del servidor). */
export const textColorFor = (key: (typeof PALETTE_KEYS)[number]): string => (key === 'warning' ? DARK_TEXT : LIGHT_TEXT);

export interface ContrastResult {
  ratio: number;
  passes: boolean;
}

/** Contraste de un color de la paleta con su texto. Un valor que no es hex válido no se evalúa (`null`). */
export const paletteContrast = (key: (typeof PALETTE_KEYS)[number], value: string): ContrastResult | null => {
  if (!isHexColor(value)) return null;
  const ratio = contrastRatio(value, textColorFor(key));
  return { ratio, passes: ratio >= MIN_CONTRAST };
};
