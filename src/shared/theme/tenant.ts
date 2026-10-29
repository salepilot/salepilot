import { CSS_VARS, FONT_STACKS } from './theme.constants';

export type AllowedTenantTypography = 'system' | 'inter' | 'roboto' | 'poppins';

export interface TenantCustomization {
  primaryColor?: string | undefined;
  /** Color de acento del negocio; se expone como --secondary-color. */
  secondaryColor?: string | undefined;
  logoUrl?: string | undefined;
  typography?: AllowedTenantTypography | undefined;
}

const HEX_COLOR_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
const ALLOWED_TYPOGRAPHIES: AllowedTenantTypography[] = ['system', 'inter', 'roboto', 'poppins'];
const DARK_TEXT = '#111827';
const LIGHT_TEXT = '#ffffff';

const getRgb = (hexColor: string): [number, number, number] => {
  const normalized = hexColor.length === 4
    ? `#${hexColor.slice(1).split('').map((digit) => `${digit}${digit}`).join('')}`
    : hexColor;
  return [
    Number.parseInt(normalized.slice(1, 3), 16),
    Number.parseInt(normalized.slice(3, 5), 16),
    Number.parseInt(normalized.slice(5, 7), 16),
  ];
};

const getRelativeLuminance = (hexColor: string): number => {
  const [red, green, blue] = getRgb(hexColor).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

export const getContrastRatio = (firstColor: string, secondColor: string): number => {
  const [lighter, darker] = [
    getRelativeLuminance(firstColor),
    getRelativeLuminance(secondColor),
  ].sort((first, second) => second - first);
  return (lighter + 0.05) / (darker + 0.05);
};

export const getAccessibleTextColor = (backgroundColor: string): string =>
  getContrastRatio(backgroundColor, DARK_TEXT) >= getContrastRatio(backgroundColor, LIGHT_TEXT)
    ? DARK_TEXT
    : LIGHT_TEXT;

const mixHexColors = (firstColor: string, secondColor: string, secondWeight: number): string => {
  const firstRgb = getRgb(firstColor);
  const secondRgb = getRgb(secondColor);
  const channels = firstRgb.map((channel, index) =>
    Math.round(channel * (1 - secondWeight) + secondRgb[index] * secondWeight)
      .toString(16)
      .padStart(2, '0')
  );
  return `#${channels.join('')}`;
};

export function validateHexColor(color: string | undefined): string | null {
  if (!color) return null;
  const trimmed = color.trim();
  if (HEX_COLOR_REGEX.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function validateHttpsUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function validateTypography(font: string | undefined): AllowedTenantTypography {
  return ALLOWED_TYPOGRAPHIES.find((allowed) => allowed === font) ?? 'system';
}

export function applyTenantStyles(customization: TenantCustomization, target?: HTMLElement) {
  const root = target ?? document.documentElement;

  const validColor = validateHexColor(customization.primaryColor);
  if (validColor) {
    const foregroundColor = getAccessibleTextColor(validColor);
    root.style.setProperty(CSS_VARS.primary, validColor);
    root.style.setProperty(CSS_VARS.primaryHover, mixHexColors(validColor, foregroundColor, 0.12));
    root.style.setProperty(CSS_VARS.primaryContrast, foregroundColor);
  }

  const validSecondaryColor = validateHexColor(customization.secondaryColor);
  if (validSecondaryColor) {
    root.style.setProperty(CSS_VARS.secondary, validSecondaryColor);
  }

  const validFont = validateTypography(customization.typography);
  if (validFont === 'inter' || validFont === 'roboto' || validFont === 'poppins') {
    root.style.setProperty(CSS_VARS.fontFamily, FONT_STACKS[validFont]);
  } else {
    root.style.removeProperty(CSS_VARS.fontFamily);
  }
}

/** Limpia los overrides de un negocio para volver al tema base del scope. */
export function resetTenantStyles(target?: HTMLElement) {
  const root = target ?? document.documentElement;
  root.style.removeProperty(CSS_VARS.primary);
  root.style.removeProperty(CSS_VARS.primaryHover);
  root.style.removeProperty(CSS_VARS.primaryContrast);
  root.style.removeProperty(CSS_VARS.secondary);
  root.style.removeProperty(CSS_VARS.fontFamily);
}
