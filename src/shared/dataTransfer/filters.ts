/** Deja solo los filtros con valor, en la forma que espera el contrato de exportación. */
export const compactFilters = (filters: Record<string, string | undefined>): Record<string, string> =>
  Object.fromEntries(Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])));
