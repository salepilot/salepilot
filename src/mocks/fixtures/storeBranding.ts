import type { components } from '@/shared/api';

export type StoreBrandingTokens = components['schemas']['StoreBrandingTokens'];

export type StoreBrandingState = StoreBrandingTokens & {
  version: number;
  updatedAt: string;
};

/**
 * Branding inicial de la tienda mock: coincide con el tema por defecto del design system,
 * para que la vista previa y la tienda pública arranquen con los mismos colores.
 */
export const createStoreBrandingFixture = (): StoreBrandingState => ({
  version: 1,
  primaryColor: '#4F46E5',
  accentColor: '#4338CA',
  typography: 'system',
  logoUrl: null,
  updatedAt: '2026-10-29T10:00:00Z',
});
