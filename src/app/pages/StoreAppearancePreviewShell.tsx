import React, { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { commerceKeys, PreviewModeProvider, storeTenantKey, usePreviewScrollbarMode } from '@/shared/commerce';
import { useTranslation } from '@/shared/i18n';
import {
  STORE_PREVIEW_READY,
  isStorePreviewNavigateMessage,
  isStorePreviewUpdateMessage,
  type StorePreviewConfig,
} from '@/shared/storefront-theme';
import { createPreviewCategories, createPreviewProducts, seedPreviewCatalog } from './appearancePreviewSamples';
import { StorePreviewRoutes } from './StorePreviewRoutes';

/**
 * Tienda real en modo vista previa. El editor la embebe desde su propio host y le envía por `postMessage`
 * la apariencia y los datos del negocio sin guardar. La configuración pública no se pide: se siembra con el
 * mensaje del panel, así el borrador y la tienda publicada no compiten. El router interno permite navegar
 * por las páginas comerciales y ver el borrador en cada una.
 */
export const StoreAppearancePreviewShell: React.FC<{ panelOrigin: string }> = ({ panelOrigin }) => {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const [config, setConfig] = useState<StorePreviewConfig | null>(null);
  // El editor pide la página de la tarea abierta justo después de la configuración, antes de que existan las rutas.
  const [startPath, setStartPath] = useState<string | undefined>(undefined);
  const catalog = useMemo(
    () => ({ products: createPreviewProducts(t), categories: createPreviewCategories(t) }),
    [t],
  );
  usePreviewScrollbarMode(panelOrigin);

  // La tienda real no consulta su catálogo desde el iframe: la apariencia se prueba con datos de ejemplo y así
  // funciona también para una tienda nueva o en borrador, sin depender de que `/store/*` esté disponible.
  useEffect(() => {
    seedPreviewCatalog(queryClient, catalog.products, catalog.categories);
  }, [catalog, queryClient]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== panelOrigin || event.source !== window.parent) return;
      const data: unknown = event.data;
      if (isStorePreviewNavigateMessage(data)) {
        setStartPath(data.path);
        return;
      }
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
      <StorePreviewRoutes panelOrigin={panelOrigin} {...(startPath ? { initialPath: startPath } : {})} />
    </PreviewModeProvider>
  );
};
