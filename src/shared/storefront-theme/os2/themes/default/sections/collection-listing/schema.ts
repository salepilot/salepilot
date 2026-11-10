import type { SectionSchema } from '../../../../schema/section';

/**
 * Listado de la categoría: título, migas, filtros, orden y rejilla de productos. Es del sistema y no se puede
 * ocultar ni eliminar: la colección siempre debe poder mostrar y filtrar el catálogo.
 */
export const collectionListingSchema = {
  type: 'collection_listing',
  nameKey: 'theme.sections.collectionListing.name',
  enabledOn: ['collection'],
  limit: 1,
  locked: true,
  settings: [],
} as const satisfies SectionSchema;
