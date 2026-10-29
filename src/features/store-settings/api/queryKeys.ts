export const storeSettingsKeys = {
  all: ['store-settings'] as const,
};

export const storeBrandingKeys = {
  all: (storeId: string) => ['store-branding', storeId] as const,
};
