import type { ReactNode } from 'react';
import type { Layer } from './uiLab.constants';

export interface BenchContext {
  /** Banco de pruebas «deshabilitado»: los controles que admiten el estado lo reciben. */
  disabled: boolean;
}

/** Una entrada del catálogo: el componente real de @salepilot/ui con sus variantes (sin copias de demostración). */
export interface CatalogEntry {
  id: string;
  /** Nombre exportado por @salepilot/ui (identificador de código, no texto de la interfaz). */
  name: string;
  layer: Layer;
  description: string;
  render: (context: BenchContext) => ReactNode;
}
