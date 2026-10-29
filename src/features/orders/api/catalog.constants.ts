export const CATALOG_PAGE_SIZE = 50;
export const CATALOG_MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const CATALOG_PRODUCT_STATUS = {
  draft: 'draft',
  active: 'active',
  archived: 'archived',
} as const;
export const CATALOG_URL_PARAMS = {
  search: 'q',
  status: 'status',
  categoryId: 'categoryId',
  collectionId: 'collectionId',
  view: 'view',
} as const;
export const CATALOG_EMPTY_RESPONSE_ERROR = 'La respuesta del catálogo está vacía.';
export const CATALOG_CSV_EXPORT_ERROR = 'No se recibió el archivo de exportación.';
export const CATALOG_CSV_FILENAME = 'salepilot-productos.csv';
export const CATALOG_CSV_TEMPLATE_FILENAME = 'salepilot-plantilla-productos.csv';
