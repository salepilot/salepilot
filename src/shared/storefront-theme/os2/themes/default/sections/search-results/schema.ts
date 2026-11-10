import type { SectionSchema } from '../../../../schema/section';

/**
 * Buscador y resultados: campo de búsqueda, filtros, orden y rejilla. Es del sistema y no se puede ocultar ni
 * eliminar: la búsqueda siempre debe ser accesible y mostrar sus estados.
 */
export const searchResultsSchema = {
  type: 'search_results',
  nameKey: 'theme.sections.searchResults.name',
  enabledOn: ['search'],
  limit: 1,
  locked: true,
  settings: [],
} as const satisfies SectionSchema;
