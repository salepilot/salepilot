import { CONTRAST_TEXT_DARK, CONTRAST_TEXT_LIGHT } from './appearance.constants';

type Rgb = readonly [number, number, number];

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;
const CHANNEL_MAX = 255;

export const isHexColor = (value: string): boolean => HEX_PATTERN.test(value);

const toRgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const toHex = ([r, g, b]: Rgb): string =>
  `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;

const linearize = (channel: number): number => {
  const value = channel / CHANNEL_MAX;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

/** Luminancia relativa de WCAG 2.x. */
export const relativeLuminance = (hex: string): number => {
  const [r, g, b] = toRgb(hex);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
};

/** Razón de contraste de WCAG 2.x, de 1 a 21. */
export const contrastRatio = (first: string, second: string): number => {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

/** Mezcla `hex` con `other`: `amount` 0 deja `hex`, 1 deja `other`. */
export const mixColors = (hex: string, other: string, amount: number): string => {
  const from = toRgb(hex);
  const to = toRgb(other);
  return toHex([
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ]);
};

/** Texto (claro u oscuro del sistema) con mejor contraste sobre `background`. */
export const readableTextOn = (background: string): string =>
  contrastRatio(background, CONTRAST_TEXT_LIGHT) >= contrastRatio(background, CONTRAST_TEXT_DARK)
    ? CONTRAST_TEXT_LIGHT
    : CONTRAST_TEXT_DARK;
