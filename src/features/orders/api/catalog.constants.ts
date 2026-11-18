export const CATALOG_PAGE_SIZE = 50;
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

/** Claves de los chips de filtros activos del catálogo (no son texto de la interfaz). */
export const CATALOG_CHIP_KEYS = { status: 'status', category: 'category', collection: 'collection' } as const;

/** Nombre del campo del archivo en la subida de imágenes (multipart, contrato `uploadCatalogImage`). */
export const CATALOG_IMAGE_FORM_FIELD = 'file';
