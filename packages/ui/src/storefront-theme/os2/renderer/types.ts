import type React from 'react';
import type { Product, ProductSummary } from '../../../shared-commerce/types';
import type { StoreAppearance } from '../../appearance.constants';
import type { ResolvedBlock } from '../schema/defaults';
import type { SettingRecord } from '../schema/field';
import type { SectionSchema } from '../schema/section';

export type HeroVariant = Exclude<StoreAppearance['heroVariant'], 'template'>;
export type CategoryVariant = 'tile' | 'chip';

export interface StorefrontCategory {
  id: string;
  name: string;
  slug: string;
  count: number;
  image?: { url: string; altText: string } | null;
}

export interface StorefrontContact {
  phone: string;
  email: string;
  address: string;
}

/** Datos de catálogo de la página. Se cargan una vez y se comparten; una sección nunca hace su propio fetch. */
export interface StorefrontPageData {
  products: readonly ProductSummary[];
  categories: readonly StorefrontCategory[];
}

/** Piezas que la ficha arma con sus propios componentes y entrega al documento para que las coloque. */
export interface StorefrontProductPage {
  info: React.ReactNode;
}

/** Contexto de presentación y navegación que la página entrega a todas las secciones. */
export interface StorefrontRenderContext {
  businessName: string;
  contact: StorefrontContact | null;
  policies: React.ReactNode;
  onExplore: () => void;
  onCategory: (slug: string) => void;
  titleRef?: React.Ref<HTMLHeadingElement>;
  isServices: boolean;
  hasAccent: boolean;
  heroVariant: HeroVariant;
  categoryVariant: CategoryVariant;
  featuredGrid: string;
  /** Producto vigente; solo existe en la ficha y lo consumen las secciones de producto. */
  product?: Product | null;
  /** Bloques de compra ya armados por la ficha. */
  productPage?: StorefrontProductPage;
}

export interface SectionComponentProps {
  sectionId: string;
  settings: SettingRecord;
  blocks: Record<string, readonly ResolvedBlock[]>;
  data: StorefrontPageData;
  context: StorefrontRenderContext;
  headingLevel: 1 | 2 | 3;
}

export interface SectionEntry {
  schema: SectionSchema;
  Component: React.ComponentType<SectionComponentProps>;
}
