import type React from 'react';
import type { IconName } from '../atoms/Icon';

/** Una entrada del catálogo: un grupo de componentes con su muestra en vivo (componentes reales, sin copias). */
export interface CatalogEntry {
  id: string;
  label: string;
  description: string;
  icon: IconName;
  Component: React.ComponentType;
}

export type CatalogThemeMode = 'light' | 'dark' | 'auto';

/** Textos del cascarón: los inyecta cada app desde su propio catálogo i18n (el paquete no traduce). */
export interface CatalogLabels {
  title: string;
  description: string;
  navLabel: string;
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
