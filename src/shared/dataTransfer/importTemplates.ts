/** Encabezados de la plantilla de contactos (ver la descripción de POST /imports en el contrato). */
export const CONTACT_CSV_HEADERS = ['full_name', 'phone', 'email', 'channel', 'tags', 'notes'] as const;

/** Encabezados de la plantilla de pedidos históricos: una fila por producto, agrupadas por order_number. */
export const ORDER_CSV_HEADERS = [
  'order_number',
  'contact_phone',
  'order_status',
  'payment_status',
  'payment_method',
  'created_at',
  'paid_at',
  'shipping_address_line',
  'shipping_city',
  'shipping_department',
  'shipping_notes',
  'shipping_cost_cop',
  'tax_amount_cop',
  'tracking_number',
  'carrier',
  'item_name',
  'item_quantity',
  'item_unit_price_cop',
] as const;

export const contactsCsvTemplate = (): string => CONTACT_CSV_HEADERS.join(',');
export const ordersCsvTemplate = (): string => ORDER_CSV_HEADERS.join(',');
