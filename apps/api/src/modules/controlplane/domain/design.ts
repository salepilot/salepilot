/** Tokens de diseño: conjunto cerrado y sin CSS libre. El servidor vuelve a validar todo, también el contraste AA. */
export type Radius = 'none' | 'sm' | 'md' | 'lg' | 'xl';
export type ComponentName = 'button' | 'input' | 'table' | 'card';

export interface DesignTokens {
  palette: { primary: string; accent: string; success: string; warning: string; danger: string };
  fontPair: 'system' | 'inter-inter' | 'manrope-inter' | 'sora-inter';
  spacing: 'compact' | 'comfortable' | 'spacious';
  radius: Radius;
  shadow: 'none' | 'soft' | 'medium';
  density: 'compact' | 'comfortable';
  components: Partial<Record<ComponentName, { radius?: Radius | 'inherit'; density?: 'compact' | 'comfortable' | 'inherit' }>>;
}

/** Valor por defecto compilado (fallback determinista cuando no hay versión publicada). */
export const DEFAULT_DESIGN_TOKENS: DesignTokens = {
  palette: { primary: '#4f46e5', accent: '#0e7490', success: '#047857', warning: '#f59e0b', danger: '#b91c1c' },
  fontPair: 'system',
  spacing: 'comfortable',
  radius: 'md',
  shadow: 'soft',
  density: 'comfortable',
  components: {},
};

export const DEFAULT_DESIGN_ID = 'default';

export const DESIGN_POLICY = {
  /** Versiones que devuelve el historial (las más recientes). PROPUESTA (ajustable). */
  historyLimit: 50,
  noteMinLength: 3,
  noteMaxLength: 300,
  /** Contraste mínimo WCAG 2.2 AA para texto normal. */
  minContrast: 4.5,
  lightText: '#ffffff',
  darkText: '#111827',
} as const;

const channel = (value: number): number => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export const luminanceOf = (hex: string): number => {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

export const contrastRatio = (a: string, b: string): number => {
  const [light, dark] = [luminanceOf(a), luminanceOf(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
};

/**
 * Errores de contraste por color: primary, accent, success y danger se usan con texto blanco; warning con texto oscuro
 * (un amarillo con texto blanco no llega a AA). Devuelve los campos con la razón en español.
 */
export const paletteContrastErrors = (palette: DesignTokens['palette']): Array<{ field: string; error: string }> => {
  const errors: Array<{ field: string; error: string }> = [];
  const check = (name: keyof DesignTokens['palette'], text: string, label: string): void => {
    const ratio = contrastRatio(palette[name], text);
    if (ratio < DESIGN_POLICY.minContrast) {
      errors.push({
        field: `palette.${name}`,
        error: `El contraste con ${label} es ${ratio.toFixed(2)}:1; el mínimo AA es ${DESIGN_POLICY.minContrast}:1.`,
      });
    }
  };
  check('primary', DESIGN_POLICY.lightText, 'el texto blanco');
  check('accent', DESIGN_POLICY.lightText, 'el texto blanco');
  check('success', DESIGN_POLICY.lightText, 'el texto blanco');
  check('danger', DESIGN_POLICY.lightText, 'el texto blanco');
  check('warning', DESIGN_POLICY.darkText, 'el texto oscuro');
  return errors;
};

export interface DesignDraftRecord {
  accountId: string;
  tokens: DesignTokens;
  /** Para `If-Match`; 0 = aún no se guardó nada. */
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
