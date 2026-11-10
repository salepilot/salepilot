import type { TemplateDocument } from '@/shared/storefront-theme';
import { useStorePageTemplate } from './useStorePageTemplate';

/**
 * Plantilla publicada de la ficha de producto. Si la tienda todavía no tiene `templates.product`, devuelve null
 * y la ficha conserva exactamente su renderizador anterior.
 */
export const useStoreProductTemplate = (): TemplateDocument | null => useStorePageTemplate('product');
