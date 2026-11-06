import type { components } from '@/shared/api';
import { DEFAULT_APPEARANCE } from '@/shared/storefront-theme';

type StoreConfig = components['schemas']['StoreConfig'];

export const PREVIEW_PRODUCT_SORT = 'popular' as const;
export const PREVIEW_SAMPLE_COUNT = 4;
export const PREVIEW_SAMPLE_BASE_PRICE_COP = 45000;
export const PREVIEW_SAMPLE_PRICE_STEP_COP = 12000;
export const PREVIEW_SAMPLE_CATEGORY_COUNT = 3;
/** SVG en línea: no depende de un CDN externo y la CSP de imágenes ya permite `data:`. */
export const PREVIEW_SAMPLE_PRODUCT_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E%3Crect width='600' height='600' fill='%23e0e7ff'/%3E%3Ctext x='300' y='315' text-anchor='middle' font-family='sans-serif' font-size='36' fill='%231e3a8a'%3EProducto%3C/text%3E%3C/svg%3E";

/** Configuración mínima mientras el editor envía la real; evita que el documento quede en blanco. */
export const DEFAULT_PREVIEW_STORE_CONFIG: StoreConfig = {
  appearance: DEFAULT_APPEARANCE,
  businessName: '',
  currency: 'COP',
  policies: {
    terms: '',
    privacy: '',
    shipping: '',
    returns: '',
    warranty: '',
    rightOfWithdrawal: '',
    paymentReversal: '',
    pqr: '',
  },
  policiesVersion: 1,
  policiesUpdatedAt: null,
  legalData: {
    companyName: '',
    nit: '',
    address: '',
    phone: '',
    supportEmail: '',
  },
  pqrChannelUrl: '',
  termsUrl: '',
  privacyUrl: '',
  assistant: { enabled: false },
};
