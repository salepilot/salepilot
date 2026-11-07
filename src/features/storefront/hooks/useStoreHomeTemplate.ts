import { useMemo } from 'react';
import { usePreviewMode, useStoreConfig } from '@/shared/commerce';
import { isMockingEnabled } from '@/shared/config/env';
import { resolveTemplateDocument, type TemplateDocument } from '@/shared/storefront-theme';

/**
 * Plantilla de la portada publicada. Si la tienda ya tiene documento OS 2.0 se usa; si no, devuelve null y la
 * portada conserva el renderizador anterior. Un documento inválido nunca rompe la tienda: cae al camino legado.
 */
export const useStoreHomeTemplate = (): TemplateDocument | null => {
  const { data: config } = useStoreConfig();
  const isPreview = usePreviewMode();
  const raw = config?.appearance?.document;

  return useMemo(
    () => resolveTemplateDocument(raw, 'home', { allowLocalImages: isPreview || isMockingEnabled }),
    [raw, isPreview],
  );
};
