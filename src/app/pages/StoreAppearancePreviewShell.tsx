import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { StorefrontRoot } from '@/features/storefront';
import {
  commerceKeys,
  PreviewInteractionGuard,
  PreviewModeProvider,
  storeTenantKey,
  usePreviewScrollbarMode,
} from '@/shared/commerce';
import { useTranslation } from '@/shared/i18n';
import {
  STORE_PREVIEW_READY,
  isStorePreviewUpdateMessage,
  type StorePreviewConfig,
} from '@/shared/storefront-theme';
import { PREVIEW_PRODUCT_SORT } from './appearancePreview.constants';
import { createPreviewCategories, createPreviewProducts, toPreviewProductsData } from './appearancePreviewSamples';

/**
 * Tienda real en modo vista previa. El editor la embebe desde su propio host y le envía por `postMessage`
 * la apariencia y los datos del negocio sin guardar. La configuración pública no se pide: se siembra con el
 * mensaje del panel, así el borrador y la tienda publicada no compiten.
 */
export const StoreAppearancePreviewShell: React.FC<{ panelOrigin: string }> = ({ panelOrigin }) => {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const [config, setConfig] = useState<StorePreviewConfig | null>(null);
  const catalog = useMemo(
    () => ({ products: createPreviewProducts(t), categories: createPreviewCategories(t) }),
    [t],
  );
  usePreviewScrollbarMode(panelOrigin);

  // La tienda real no consulta su catálogo desde el iframe: la apariencia se prueba con datos de ejemplo y así
  // funciona también para una tienda nueva o en borrador, sin depender de que `/store/*` esté disponible.
  useEffect(() => {
    queryClient.setQueryDefaults(commerceKeys.categories, { staleTime: Infinity });
    queryClient.setQueryDefaults(commerceKeys.productsAll, { staleTime: Infinity });
    queryClient.setQueryData(commerceKeys.categories, catalog.categories);
    queryClient.setQueryData(commerceKeys.products({ sort: PREVIEW_PRODUCT_SORT }), toPreviewProductsData(catalog.products));
  }, [catalog, queryClient]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== panelOrigin || event.source !== window.parent) return;
      const data: unknown = event.data;
      if (!isStorePreviewUpdateMessage(data)) return;
      queryClient.setQueryData(commerceKeys.storeConfig(storeTenantKey()), data.config);
      setConfig(data.config);
    };

    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: STORE_PREVIEW_READY }, panelOrigin);
    return () => window.removeEventListener('message', onMessage);
  }, [panelOrigin, queryClient]);

  if (!config) {
    return <div aria-hidden="true" className="min-h-screen animate-pulse bg-[var(--color-surface-subtle)]" />;
  }

  return (
    <PreviewModeProvider>
      <div inert>
        <StorefrontRoot />
      </div>
      {/* La tienda real no se navega ni se compra dentro del editor; el scroll sigue funcionando. */}
      <PreviewInteractionGuard />
    </PreviewModeProvider>
  );
};
