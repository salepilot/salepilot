import { useMemo } from 'react';
import { usePreviewMode, useStoreConfig } from '@/shared/commerce';
import { isMockingEnabled } from '@/shared/config/env';
import { resolveTemplateDocument, type TemplateDocument, type TemplatePage } from '@/shared/storefront-theme';

/**
 * Plantilla publicada de una página de sistema (producto, colección, búsqueda, carrito o 404). Si la tienda
 * todavía no tiene `templates.<page>` o el documento no es válido, devuelve null y la página conserva
 * exactamente su renderizador anterior.
 */
export const useStorePageTemplate = (page: TemplatePage): TemplateDocument | null => {
  const { data: config } = useStoreConfig();
  const isPreview = usePreviewMode();
  const raw = config?.appearance?.document;

  return useMemo(
    () => resolveTemplateDocument(raw, page, { allowLocalImages: isPreview || isMockingEnabled }),
    [raw, page, isPreview],
  );
};
