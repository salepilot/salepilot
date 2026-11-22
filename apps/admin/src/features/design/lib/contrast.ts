import { CONTRAST_BACKGROUND, CONTRAST_MIN, HEX_PATTERN } from './design.constants';

const channel = (value: number): number => {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};

/** Relación de contraste WCAG entre dos colores `#rrggbb`. */
export const contrastRatio = (a: string, b: string): number => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

/** Contraste de un color sobre blanco, o `null` si no es un `#rrggbb` válido. */
export const contrastOnWhite = (hex: string): number | null => (HEX_PATTERN.test(hex) ? contrastRatio(hex, CONTRAST_BACKGROUND) : null);

export const meetsAa = (hex: string): boolean => {
  const ratio = contrastOnWhite(hex);
  return ratio !== null && ratio >= CONTRAST_MIN;
};
