/** Listas cerradas del esquema de tokens (espejo de `CpDesignTokens` en el contrato). Nunca CSS libre. */
export const FONT_PAIRS = ['system', 'inter-inter', 'manrope-inter', 'sora-inter'] as const;
export const SPACINGS = ['compact', 'comfortable', 'spacious'] as const;
export const RADII = ['none', 'sm', 'md', 'lg', 'xl'] as const;
export const SHADOWS = ['none', 'soft', 'medium'] as const;
export const DENSITIES = ['compact', 'comfortable'] as const;
export const COMPONENT_NAMES = ['button', 'input', 'table', 'card'] as const;
export const COMPONENT_RADII = ['inherit', ...RADII] as const;
export const COMPONENT_DENSITIES = ['inherit', ...DENSITIES] as const;
export const PALETTE_KEYS = ['primary', 'accent', 'success', 'warning', 'danger'] as const;
/** Valor que el selector de un componente toma cuando no define el suyo. */
export const INHERIT = 'inherit';
/** Color de la vista previa mientras el valor escrito aún no es hexadecimal válido. */
export const PREVIEW_FALLBACK_COLOR = '#9ca3af';

export const NOTE_MIN_LENGTH = 3;
export const NOTE_MAX_LENGTH = 300;

/** Contraste mínimo WCAG 2.2 AA para texto normal; espejo de `DESIGN_POLICY` de la API. */
export const MIN_CONTRAST = 4.5;
export const LIGHT_TEXT = '#ffffff';
export const DARK_TEXT = '#111827';

/** Radios en píxeles solo para la vista previa (valores calculados, asignados por CSSOM). */
export const PREVIEW_RADIUS_PX = { none: 0, sm: 4, md: 8, lg: 12, xl: 20 } as const;
export const PREVIEW_PADDING_PX = { compact: 8, comfortable: 14, spacious: 22 } as const;
export const PREVIEW_SHADOW = { none: 'none', soft: '0 1px 3px rgba(0,0,0,0.12)', medium: '0 6px 16px rgba(0,0,0,0.18)' } as const;
