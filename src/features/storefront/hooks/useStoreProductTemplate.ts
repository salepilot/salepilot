import { useMemo } from 'react';
import { usePreviewMode, useStoreConfig } from '@/shared/commerce';
import { isMockingEnabled } from '@/shared/config/env';
import { resolveTemplateDocument, type TemplateDocument } from '@/shared/storefront-theme';

/**
 * Plantilla publicada de la ficha de producto. Si la tienda todavía no tiene `templates.product`, devuelve null
 * y la ficha conserva exactamente su renderizador anterior.
 */
export const useStoreProductTemplate = (): TemplateDocument | null => {
  const { data: config } = useStoreConfig();
  const isPreview = usePreviewMode();
  const raw = config?.appearance?.document;

  return useMemo(
    () => resolveTemplateDocument(raw, 'product', { allowLocalImages: isPreview || isMockingEnabled }),
    [raw, isPreview],
  );
};
