export const checkoutKeys = {
  all: (checkoutId: string) => ['checkout', checkoutId] as const,
  delivery: (checkoutId: string) => ['checkout', checkoutId, 'delivery'] as const,
  payment: (checkoutId: string) => ['checkout', checkoutId, 'payment'] as const,
};

export const extensionKeys = {
  list: (tenantKey: string) => ['store', tenantKey, 'extensions'] as const,
};

export const orderKeys = {
  detail: (orderId: string) => ['order', orderId] as const,
};
