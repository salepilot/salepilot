export const commerceKeys = {
  products: (params: unknown) => ['products', params] as const,
  listing: (params: unknown) => ['listing', params] as const,
  product: (slug: string) => ['product', slug] as const,
  categories: ['categories'] as const,
  searchSuggestions: (q: string) => ['search-suggestions', q] as const,
  storeConfig: ['store-config'] as const,
  cartAll: ['cart'] as const,
  cart: (cartId: string | null) => ['cart', cartId] as const,
};
