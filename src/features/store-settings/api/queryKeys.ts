export const storeSettingsKeys = {
  all: ['store-settings'] as const,
  payments: ['store-settings', 'payments'] as const,
  purchaseRules: ['store-settings', 'purchase-rules'] as const,
  deliveryOptions: ['store-settings', 'delivery-options'] as const,
  extensions: ['store-settings', 'extensions'] as const,
  versions: ['store-settings', 'appearance', 'versions'] as const,
  policyVersions: ['store-settings', 'policies', 'versions'] as const,
  guidance: ['store-settings', 'appearance', 'guidance'] as const,
  media: ['store-settings', 'appearance', 'images'] as const,
};
