import { APPEARANCE_ATTRIBUTE, type StoreAppearance, type StoreDensity, type StoreRadius } from './appearance.constants';
import { readableTextOn } from './color';
import { STORE_FONT_PAIRS } from './fonts.constants';
import { derivePrimaryPalette } from './palette';

const RADIUS_REM: Readonly<Record<StoreRadius, string>> = { none: '0rem', sm: '0.25rem', md: '0.5rem', lg: '0.875rem' };
/** Escala del espaciado de tarjetas y rejillas: 1 = cómodo; compacto reduce un cuarto. */
const DENSITY_SCALE: Readonly<Record<StoreDensity, string>> = { comfortable: '1', compact: '0.75' };

/** Variables de tema que la apariencia fija; los tokens del sistema (src/index.css) leen estos nombres. */
export const APPEARANCE_CSS_VARS = {
  primary: '--primary-color',
  primaryHover: '--primary-color-hover',
  primaryLight: '--primary-color-light',
  primaryContrast: '--primary-color-contrast',
  secondary: '--secondary-color',
  accent: '--store-accent',
  accentContrast: '--store-accent-contrast',
  fontBody: '--font-family',
  fontHeading: '--store-font-heading',
  radius: '--border-radius',
  density: '--store-density',
} as const;

/** Valores calculados (permitido por CSSOM): nunca hay CSS libre, todo sale de la lista curada. */
export const appearanceToCssVars = (appearance: StoreAppearance): Record<string, string> => {
  const palette = derivePrimaryPalette(appearance.colors.primary);
  const fonts = STORE_FONT_PAIRS[appearance.fontPairId];
  const vars: Record<string, string> = {
    [APPEARANCE_CSS_VARS.primary]: palette.base,
    [APPEARANCE_CSS_VARS.primaryHover]: palette.hover,
    [APPEARANCE_CSS_VARS.primaryLight]: palette.light,
    [APPEARANCE_CSS_VARS.primaryContrast]: palette.contrast,
    [APPEARANCE_CSS_VARS.fontBody]: fonts.body,
    [APPEARANCE_CSS_VARS.fontHeading]: fonts.heading,
    [APPEARANCE_CSS_VARS.radius]: RADIUS_REM[appearance.radius],
    [APPEARANCE_CSS_VARS.density]: DENSITY_SCALE[appearance.density],
  };
  const { accent } = appearance.colors;
  if (accent !== null) {
    vars[APPEARANCE_CSS_VARS.accent] = accent;
    vars[APPEARANCE_CSS_VARS.accentContrast] = readableTextOn(accent);
    vars[APPEARANCE_CSS_VARS.secondary] = accent;
  }
  return vars;
};

const ALL_VARS: readonly string[] = Object.values(APPEARANCE_CSS_VARS);

/** Aplica la apariencia al elemento raíz de la tienda (o de su vista previa), sin tocar el resto de la página. */
export const applyAppearance = (element: HTMLElement, appearance: StoreAppearance): void => {
  clearAppearance(element);
  for (const [name, value] of Object.entries(appearanceToCssVars(appearance))) {
    element.style.setProperty(name, value);
  }
  element.setAttribute(APPEARANCE_ATTRIBUTE.template, appearance.templateId);
  if (appearance.layoutId) element.setAttribute(APPEARANCE_ATTRIBUTE.layout, appearance.layoutId);
  else element.removeAttribute(APPEARANCE_ATTRIBUTE.layout);
  element.setAttribute(APPEARANCE_ATTRIBUTE.density, appearance.density);
};

export const clearAppearance = (element: HTMLElement): void => {
  for (const name of ALL_VARS) element.style.removeProperty(name);
  element.removeAttribute(APPEARANCE_ATTRIBUTE.template);
  element.removeAttribute(APPEARANCE_ATTRIBUTE.layout);
  element.removeAttribute(APPEARANCE_ATTRIBUTE.density);
};
