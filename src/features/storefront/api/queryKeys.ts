export const storefrontKeys = {
  all: ['storefront'] as const,
  config: () => [...storefrontKeys.all, 'config'] as const,
  products: (filters?: Record<string, any>) => [...storefrontKeys.all, 'products', filters] as const,
  productDetail: (id: string) => [...storefrontKeys.all, 'product', id] as const,
  search: (query: string) => [...storefrontKeys.all, 'search', query] as const,
  cart: (cartId: string) => [...storefrontKeys.all, 'cart', cartId] as const,
};
