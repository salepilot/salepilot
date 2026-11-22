import type { TranslationDictionary } from '../../types';

export const orders: NonNullable<TranslationDictionary['orders']> = {
  managementTitle: 'Order Management',
  managementSubtitle: 'Filter, view, and update your store\'s orders',
  backToList: 'Back to the orders list',
  showing_one: 'Showing {{count}} order',
  showing_other: 'Showing {{count}} orders',
  loadError: 'Error loading orders',
  loadErrorDesc: 'There was a problem getting the orders list. Check your connection.',
  emptyTitle: 'No orders found',
  emptyDesc: 'Try adjusting the search filters or the date range.',
  loadMore: 'Load more orders',
};
