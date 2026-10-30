import { panelPath } from '@/shared/navigation';

/** Rutas internas del Catálogo (identificadores, no texto visible). */
export const CATALOG_PATH = panelPath.catalog();
export const catalogNewPath = (): string => panelPath.catalogNew();
export const catalogProductPath = (id: string): string => panelPath.catalogProduct(id);
export const catalogProductEditPath = (id: string): string => panelPath.catalogProductEdit(id);
