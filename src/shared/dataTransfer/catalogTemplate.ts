/** Encabezados de la plantilla de importación del catálogo, en el orden que acepta el servidor. */
export const CATALOG_CSV_HEADERS = [
  'product_id',
  'title',
  'slug',
  'description_html',
  'status',
  'category_id',
  'collection_ids',
  'tags',
  'image_urls',
  'seo_title',
  'seo_description',
  'track_inventory',
  'option_names',
  'variant_title',
  'sku',
  'price_cop',
  'compare_at_price_cop',
  'quantity',
  'option_values',
] as const;

export const catalogCsvTemplate = (): string => CATALOG_CSV_HEADERS.join(',');
