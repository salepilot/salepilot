/**
 * Tokens de diseño de la plataforma (Design Admin). PROPUESTA (ajustable): conjunto cerrado de valores curados; nunca CSS
 * libre. Cada color de la paleta debe alcanzar contraste AA (4,5:1) sobre blanco, que es donde se usan como texto, borde
 * activo o relleno con texto blanco. Registrado en `docs/backend/decisiones.md`, «Design Admin del Control Plane».
 */
export type DesignRadius = 'none' | 'sm' | 'md' | 'lg' | 'xl';
export type DesignDensity = 'compact' | 'comfortable';
export interface DesignComponentVariant {
  radius?: 'inherit' | DesignRadius;
  density?: 'inherit' | DesignDensity;
}
export interface DesignTokens {
  palette: { primary: string; accent: string; success: string; warning: string; danger: string };
  fontPair: 'system' | 'inter-inter' | 'manrope-inter' | 'sora-inter';
  spacing: 'compact' | 'comfortable' | 'spacious';
  radius: DesignRadius;
  shadow: 'none' | 'soft' | 'medium';
  density: DesignDensity;
  components: { button?: DesignComponentVariant; input?: DesignComponentVariant; table?: DesignComponentVariant; card?: DesignComponentVariant };
}

export const DESIGN_POLICY = {
  /** Mínimo AA para texto normal. */
  minContrast: 4.5,
  /** Fondo contra el que se mide cada color de la paleta. */
  contrastBackground: '#ffffff',
  noteMinLength: 3,
  noteMaxLength: 300,
  /** Versiones que se conservan para el historial y el rollback. */
  maxVersions: 200,
} as const;

/** Id de la versión compilada (la que rige mientras nadie ha publicado). */
export const DEFAULT_DESIGN_VERSION_ID = 'default';
export const DEFAULT_DESIGN_PUBLISHED_AT = new Date('2026-01-01T00:00:00.000Z');

export const DEFAULT_DESIGN_TOKENS: DesignTokens = {
  palette: { primary: '#4f46e5', accent: '#0e7490', success: '#15803d', warning: '#b45309', danger: '#b91c1c' },
  fontPair: 'system',
  spacing: 'comfortable',
  radius: 'md',
  shadow: 'soft',
  density: 'comfortable',
  components: {},
};

export interface DesignDraftRecord {
  accountId: string;
  tokens: DesignTokens;
  version: number;
  updatedAt: Date;
  baseVersionId: string | null;
}

export interface DesignVersionRecord {
  id: string;
  tokens: DesignTokens;
  note: string;
  publishedAt: Date;
  publishedBy: string | null;
}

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

const PALETTE_KEYS = ['primary', 'accent', 'success', 'warning', 'danger'] as const;

/** Normaliza los colores a minúsculas para que dos escrituras equivalentes sean iguales. */
export const normalizeTokens = (tokens: DesignTokens): DesignTokens => ({
  ...tokens,
  palette: {
    primary: tokens.palette.primary.toLowerCase(),
    accent: tokens.palette.accent.toLowerCase(),
    success: tokens.palette.success.toLowerCase(),
    warning: tokens.palette.warning.toLowerCase(),
    danger: tokens.palette.danger.toLowerCase(),
  },
});

/** Campos que incumplen el contraste AA (vacío = válido). */
export const contrastProblems = (tokens: DesignTokens): Array<{ field: string; error: string }> =>
  PALETTE_KEYS.flatMap((key) => {
    const ratio = contrastRatio(tokens.palette[key], DESIGN_POLICY.contrastBackground);
    return ratio >= DESIGN_POLICY.minContrast
      ? []
      : [{ field: `palette.${key}`, error: `El contraste sobre blanco es ${ratio.toFixed(2)}:1; el mínimo AA es ${DESIGN_POLICY.minContrast}:1. Elige un tono más oscuro.` }];
  });
