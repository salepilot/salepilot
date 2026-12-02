import type React from 'react';
import type { IconName } from '../atoms/Icon';

/** Una entrada del catálogo: un grupo de componentes con su muestra en vivo (componentes reales, sin copias). */
export interface CatalogEntry {
  id: string;
  label: string;
  description: string;
  icon: IconName;
  /** Grupo de la navegación (por ejemplo, la capa de Atomic Design). Sin grupo, la entrada va suelta. */
  group?: string;
  /** Texto extra que la búsqueda también revisa (nombres de componentes, dónde se usa). */
  keywords?: string;
  Component: React.ComponentType;
}

export interface CatalogGroup {
  id: string;
  label: string;
}

export type CatalogThemeMode = 'light' | 'dark' | 'auto';

/** Textos del cascarón: los inyecta cada app desde su propio catálogo i18n (el paquete no traduce). */
export interface CatalogLabels {
  title: string;
  description: string;
  navLabel: string;
  /** Búsqueda de entradas (solo con grupos). */
  searchLabel?: string;
  searchPlaceholder?: string;
  noResults?: string;
  countLabel?: (count: number) => string;
  themeLabel: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  labTitle: string;
  labDescription: string;
  widthLabel: string;
  widthFull: string;
  widthPx: (width: number) => string;
  stateLabel: string;
  stateNormal: string;
  stateDisabled: string;
  reset: string;
  /** Solo en la variante `page` (iframe de vista previa). */
  frameTitle?: (width: number) => string;
  previewTitle?: string;
  loading: string;
}
