/**
 * PROPUESTA (ajustable): espejo de `DESIGN_POLICY` de la API y de `CpDesignTokens` del contrato. El servidor valida
 * siempre: esto solo evita una petición que se sabe inválida.
 */
export const CONTRAST_MIN = 4.5;
export const CONTRAST_BACKGROUND = '#ffffff';
export const NOTE_MIN_LENGTH = 3;
export const NOTE_MAX_LENGTH = 300;
export const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

export const PALETTE_KEYS = ['primary', 'accent', 'success', 'warning', 'danger'] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];
export const FONT_PAIRS = ['system', 'inter-inter', 'manrope-inter', 'sora-inter'] as const;
export const SPACINGS = ['compact', 'comfortable', 'spacious'] as const;
export const RADII = ['none', 'sm', 'md', 'lg', 'xl'] as const;
export const SHADOWS = ['none', 'soft', 'medium'] as const;
export const DENSITIES = ['compact', 'comfortable'] as const;
export const COMPONENT_KEYS = ['button', 'input', 'table', 'card'] as const;
export type ComponentKey = (typeof COMPONENT_KEYS)[number];
export const INHERIT = 'inherit';

/** Valores calculados de la vista previa (rem para el radio y el espacio, sombra como valor de CSS). */
export const RADIUS_VALUES = { none: '0rem', sm: '0.25rem', md: '0.5rem', lg: '0.75rem', xl: '1rem' } as const;
export const SPACING_VALUES = { compact: '0.5rem', comfortable: '1rem', spacious: '1.5rem' } as const;
export const SHADOW_VALUES = { none: 'none', soft: '0 1px 3px rgb(0 0 0 / 0.12)', medium: '0 6px 16px rgb(0 0 0 / 0.18)' } as const;
export const DENSITY_VALUES = { compact: '0.375rem', comfortable: '0.75rem' } as const;

/** Código de la API cuando la versión editada ya no es la vigente (409). */
export const VERSION_CONFLICT_CODE = 'version_conflict';
export const NOT_FOUND_STATUS = 404;
export const INVALID_RESPONSE = { status: 502, code: 'invalid_response', requestIdHeader: 'x-request-id' } as const;

export const DRAFT_QUERY_KEY = 'design-draft';
export const VERSIONS_QUERY_KEY = 'design-versions';
export const SKELETON_VERSIONS = 3;
export const PREVIEW_CONTRAST = '#ffffff';
