import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { extensionKeys, StorefrontHome, StorefrontRoot } from '@/features/storefront';
import {
  commerceKeys,
  PreviewInteractionGuard,
  PreviewModeProvider,
  storeTenantKey,
  usePreviewScrollbarMode,
} from '@/shared/commerce';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import {
  STORE_PREVIEW_READY,
  isStorePreviewUpdateMessage,
} from '@/shared/storefront-theme';
import { DEFAULT_PREVIEW_STORE_CONFIG, PREVIEW_PRODUCT_SORT } from './appearancePreview.constants';
import { createPreviewCategories, createPreviewProducts, toPreviewProductsData } from './appearancePreviewSamples';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Caché propia con datos de ejemplo: la vista previa no comparte consultas con el panel ni con la tienda publicada. */
const createPreviewClient = (t: Translate): QueryClient => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const products = createPreviewProducts(t);
  const categories = createPreviewCategories(t);

  client.setQueryData(commerceKeys.categories, categories);
  client.setQueryData(commerceKeys.products({ sort: PREVIEW_PRODUCT_SORT }), toPreviewProductsData(products));
  client.setQueryData(commerceKeys.storeConfig(storeTenantKey()), DEFAULT_PREVIEW_STORE_CONFIG);
  client.setQueryData(extensionKeys.list(storeTenantKey()), []);
  return client;
};

/**
 * Documento real de la tienda para el iframe del editor de apariencia. Monta las mismas páginas y componentes
 * que la tienda pública, con datos de ejemplo, y recibe la apariencia sin guardar por `postMessage`.
 * Así las media queries, `matchMedia`, `innerWidth` y el scroll son los del navegador, no los del panel.
 */
export const AppearancePreviewPage: React.FC = () => {
  const { t } = useTranslation();
  const [client] = useState(() => createPreviewClient(t));
  usePreviewScrollbarMode(window.location.origin);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data: unknown = event.data;
      if (!isStorePreviewUpdateMessage(data)) return;
      client.setQueryData(commerceKeys.storeConfig(storeTenantKey()), data.config);
    };

    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: STORE_PREVIEW_READY }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [client]);

  return (
    <QueryClientProvider client={client}>
      <PreviewModeProvider>
        <div inert className="min-h-screen">
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<StorefrontRoot />}>
                <Route index element={<StorefrontHome />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </div>
      </PreviewModeProvider>
      {/* La vista previa no se navega ni se compra; el scroll sigue funcionando. */}
      <PreviewInteractionGuard />
    </QueryClientProvider>
  );
};
