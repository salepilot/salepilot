import type { components } from '@/shared/api';

type Schemas = components['schemas'];

export type StoreAppearance = Schemas['StoreAppearance'];
export type StoreTemplateId = StoreAppearance['templateId'];
export type StoreFontPairId = StoreAppearance['fontPairId'];
export type StoreRadius = StoreAppearance['radius'];
export type StoreDensity = StoreAppearance['density'];
export type StoreSectionKey = StoreAppearance['sections'][number]['key'];
export type StoreAppearanceImage = Schemas['StoreAppearanceImage'];
export type StoreImageKind = 'logo' | 'hero' | 'story';

/** Superficie clara de la tienda (--color-surface en src/index.css): la tienda no tiene modo oscuro. */
export const STORE_SURFACE_COLOR = '#fcfcfd';
export const CONTRAST_TEXT_LIGHT = '#ffffff';
export const CONTRAST_TEXT_DARK = '#111827';

/** WCAG 2.2 AA: texto normal y componentes de interfaz. */
export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_UI_CONTRAST = 3;

export const IMAGE_ACCEPTED_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const IMAGE_ALT_MAX_LENGTH = 160;

export const STORE_RADII: readonly StoreRadius[] = ['none', 'sm', 'md', 'lg'];
export const STORE_DENSITIES: readonly StoreDensity[] = ['compact', 'comfortable'];

/** Rutas de campo, iguales a las de `details.fields` del 422 del servidor. */
export const APPEARANCE_FIELD = {
  primary: 'appearance.colors.primary',
  accent: 'appearance.colors.accent',
  sections: 'appearance.sections',
} as const;

/** Atributos que la tienda lleva en su elemento raíz para que el CSS y las plantillas reaccionen. */
export const APPEARANCE_ATTRIBUTE = {
  template: 'data-store-template',
  density: 'data-store-density',
} as const;
