import React, { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { extensionKeys } from '@/features/storefront';
import { commerceKeys, PreviewModeProvider, storeTenantKey, usePreviewScrollbarMode } from '@/shared/commerce';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { STORE_PREVIEW_READY, isStorePreviewUpdateMessage } from '@/shared/storefront-theme';
import { DEFAULT_PREVIEW_STORE_CONFIG } from './appearancePreview.constants';
import { createPreviewCategories, createPreviewProducts, seedPreviewCatalog } from './appearancePreviewSamples';
import { StorePreviewRoutes } from './StorePreviewRoutes';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Caché propia con datos de ejemplo: la vista previa no comparte consultas con el panel ni con la tienda publicada. */
const createPreviewClient = (t: Translate): QueryClient => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const products = createPreviewProducts(t);
  const categories = createPreviewCategories(t);

  seedPreviewCatalog(client, products, categories);
  client.setQueryData(commerceKeys.storeConfig(storeTenantKey()), DEFAULT_PREVIEW_STORE_CONFIG);
  client.setQueryData(extensionKeys.list(storeTenantKey()), []);
  return client;
};

/**
 * Documento real de la tienda para el iframe del editor de apariencia. Monta las mismas páginas y componentes
 * que la tienda pública, con datos de ejemplo, y recibe la apariencia sin guardar por `postMessage`.
 * La persona puede navegar por inicio, categoría, búsqueda, ficha, carrito y páginas legales viendo el borrador.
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
        <StorePreviewRoutes panelOrigin={window.location.origin} />
      </PreviewModeProvider>
    </QueryClientProvider>
  );
};
