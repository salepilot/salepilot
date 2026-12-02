import type { StoreDensity } from '../../storefront-theme/appearance.constants';
import type { StorefrontLayoutId } from '../../storefront-theme/layouts.constants';
import { RESPONSIVE_GRID } from '../../responsive.constants';
import type { HeroBannerVariant } from '../organisms/HeroBanner';

const AIRY_GAP = { compact: 'gap-10', comfortable: 'gap-14' } as const;

/** Cómo se pinta el inicio de una estructura: la portada, la rejilla de productos y las categorías. */
export interface StoreHomePresentation {
  heroVariant: HeroBannerVariant;
  featuredGrid: string;
  categoryVariant: 'tile' | 'chip';
  /** Separación entre secciones; sustituye la de la densidad cuando la estructura pide más aire. */
  sectionGap?: Readonly<Record<StoreDensity, string>>;
}

/**
 * Presentación por estructura. `catalog_grid` y `monoproduct_hero` tienen su propia plantilla;
 * las demás comparten `StoreHomeLayout` y se distinguen solo por estos valores curados.
 */
export const STORE_HOME_PRESENTATION: Readonly<Partial<Record<StorefrontLayoutId, StoreHomePresentation>>> = {
  // En la estructura editorial las categorías se ven como tarjetas con imagen: las píldoras de texto
  // se perdían entre tanta fotografía y no daban ninguna pista visual del catálogo.
  editorial_magazine: { heroVariant: 'image', featuredGrid: RESPONSIVE_GRID.plans, categoryVariant: 'tile', sectionGap: AIRY_GAP },
  minimalist: { heroVariant: 'compact', featuredGrid: RESPONSIVE_GRID.storeMinimal, categoryVariant: 'chip', sectionGap: AIRY_GAP },
  promotional_retail: { heroVariant: 'banner', featuredGrid: RESPONSIVE_GRID.storeCatalog, categoryVariant: 'tile' },
  visual_shopping: { heroVariant: 'image', featuredGrid: RESPONSIVE_GRID.storeVisual, categoryVariant: 'tile' },
};
