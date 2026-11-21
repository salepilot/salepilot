import { newId } from '../shared/ids.js';
import { createStoreRoutes } from '../modules/store/http/routes.js';
import { type StoreDeps } from '../modules/store/application/settingsUseCases.js';
import { listProviderViews } from '../modules/payments/application/useCases.js';
import { createMongoProviderStore } from '../modules/payments/infrastructure/mongoPaymentStore.js';
import { createMongoStoreSettingsStore } from '../modules/store/infrastructure/mongoStoreSettingsStore.js';
import { createMongoAppearanceStore } from '../modules/store/infrastructure/mongoAppearanceStore.js';
import { createMongoStorefrontReader } from '../modules/catalog/infrastructure/mongoStorefrontReader.js';
import { createImageUploader } from '../infrastructure/files/imageUploader.js';
import { createCatalogRoutes } from '../modules/catalog/http/routes.js';
import { createHtmlSanitizer } from '../modules/catalog/infrastructure/htmlSanitizer.js';
import { createMongoProductStore } from '../modules/catalog/infrastructure/mongoProductStore.js';
import { createMongoTaxonomyStore } from '../modules/catalog/infrastructure/mongoTaxonomyStore.js';
import type { Platform } from './platform.js';
import type { Access } from './access.js';

/** Catálogo, tienda y lectura pública: el módulo de tienda solo lee el estado de las pasarelas (sin llaves) por un puerto. */
export const composeStorefront = (p: Platform, access: Access) => {
  const { config, mongo, clock, storage } = p;
  const { authStore, guards } = access;
  const catalogRoutes = createCatalogRoutes({
    products: createMongoProductStore(mongo.db),
    taxonomy: createMongoTaxonomyStore(mongo.db),
    images: createImageUploader(storage),
    sanitizer: createHtmlSanitizer(),
    gate: guards,
    clock,
  });

  const storePort = new URL(config.APP_BASE_URL).port;
  const storeDomains = [...(config.STORE_PUBLIC_DOMAIN ? [config.STORE_PUBLIC_DOMAIN] : []), config.STORE_LOCAL_DOMAIN];
  const storefront = createMongoStorefrontReader(mongo.db);
  const providerStore = createMongoProviderStore(mongo.db);
  const storeImages = createImageUploader(storage);
  const storeDeps: StoreDeps = {
    settings: createMongoStoreSettingsStore(mongo.db),
    catalog: storefront,
    appearance: createMongoAppearanceStore(mongo.db),
    files: {
      uploadImage: (tenantId, folder, bytes) => storeImages.upload(tenantId, folder, bytes),
      isOwnImageUrl: (url) => storeImages.isOwnUrl(url),
      // Archivos privados (RUT): clave nueva por archivo bajo el negocio; se leen solo con una dirección temporal.
      putPrivate: async (tenantId, folder, extension, contentType, bytes) => {
        const key = `${tenantId}/${folder}/${newId('rut')}.${extension}`;
        await storage.put(key, bytes, contentType);
        return key;
      },
      readUrl: (key, expiresSeconds) => storage.presign(key, { method: 'GET', expiresSeconds }),
    },
    people: { nameOf: async (userId) => (await authStore.findUserById(userId))?.fullName ?? null },
    payments: { list: (tenantId) => listProviderViews(providerStore, tenantId) },
    tenants: {
      nameOf: async (tenantId) => (await authStore.findTenants([tenantId]))[0]?.name ?? null,
      isSuspended: async (tenantId) => (await authStore.findTenants([tenantId]))[0]?.suspended === true,
    },
    gate: guards,
    clock,
    publicUrlOf: (slug) =>
      config.STORE_PUBLIC_DOMAIN
        ? `https://${slug}.${config.STORE_PUBLIC_DOMAIN}`
        : `http://${slug}.${config.STORE_LOCAL_DOMAIN}${storePort ? `:${storePort}` : ""}`,
    apiPublicUrl: config.API_PUBLIC_URL ?? `http://localhost:${config.PORT}`,
    storeDomains,
  };
  const storeRoutes = createStoreRoutes(storeDeps);
  return { catalogRoutes, storefront, providerStore, storeDeps, storeRoutes };
};

export type Storefront = ReturnType<typeof composeStorefront>;
