/** Nombres de eventos de analítica de la tienda (identificadores, no texto visible). */
export const STORE_EVENTS = {
  viewCart: 'view_cart',
  viewItem: 'view_item',
  viewItemList: 'view_item_list',
  filterApplied: 'filter_applied',
  search: 'search',
  addToCart: 'add_to_cart',
  removeFromCart: 'remove_from_cart',
  assistantOpen: 'assistant_open',
  assistantStarterClick: 'assistant_starter_click',
  assistantQuickReply: 'assistant_quick_reply',
  assistantAddToCart: 'assistant_add_to_cart',
  assistantReserveClick: 'assistant_reserve_click',
  assistantHandoffRequest: 'assistant_handoff_request',
} as const;

/** Origen de la apertura del asesor; identificador de analítica, no texto visible. */
export const ASSISTANT_ANALYTICS_SOURCE = {
  header: 'header',
  launcher: 'launcher',
  product: 'product',
  assistant: 'assistant',
} as const;
