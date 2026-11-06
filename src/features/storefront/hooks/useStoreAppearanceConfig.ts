import { useMemo } from 'react';
import { usePreviewMode, useStoreConfig } from '@/shared/commerce';
import { isMockingEnabled } from '@/shared/config/env';
import { resolveAppearance, type StoreAppearance } from '@/shared/storefront-theme';

/**
 * Apariencia publicada de la tienda, ya validada. Mientras carga la configuración, o si el servidor no trae
 * el bloque `appearance` o trae uno inválido o ilegible, devuelve la apariencia por defecto (el aspecto
 * histórico), así que la tienda nunca queda rota ni sin estilos. La identidad de la referencia es estable
 * mientras la configuración no cambie.
 *
 * En el mock las imágenes subidas se guardan como `data:` porque no hay CDN; se admiten igual que en la
 * vista previa para que la tienda muestre la foto real. Fuera del mock la validación estricta no cambia.
 */
export const useStoreAppearanceConfig = (): StoreAppearance => {
  const { data: config } = useStoreConfig();
  const isPreview = usePreviewMode();
  const raw = config?.appearance;
  return useMemo(
    () => resolveAppearance(raw, { allowLocalImages: isPreview || isMockingEnabled }),
    [raw, isPreview],
  );
};
