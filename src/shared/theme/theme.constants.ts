/** Identificadores del tema (consultas CSS, atributos del documento, valores iniciales). */
export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';
export const THEME_ATTRIBUTE = 'data-theme';
export const DARK_CLASS = 'dark';
export const DEFAULT_PRIMARY_COLOR = '#4F46E5';
export const DEFAULT_SECONDARY_COLOR = '#4338CA';
export const DEFAULT_CURRENCY = 'COP';
export const DEFAULT_TYPOGRAPHY = 'system';

/** Variables CSS que personaliza cada negocio. */
export const CSS_VARS = {
  primary: '--primary-color',
  primaryHover: '--primary-color-hover',
  primaryContrast: '--primary-color-contrast',
  secondary: '--secondary-color',
  fontFamily: '--font-family',
} as const;

export const FONT_STACKS = {
  inter: "'Inter', system-ui, sans-serif",
  roboto: "'Roboto', system-ui, sans-serif",
  poppins: "'Poppins', system-ui, sans-serif",
} as const;
