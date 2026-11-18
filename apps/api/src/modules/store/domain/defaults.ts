import type { StoreAppearance, StoreLegalData, StoreManualPayments, StorePolicies, StorePurchaseRules } from './types.js';

/**
 * Valores con los que nace la tienda de un negocio. Ningún texto legal se inventa: los datos, las políticas y los
 * enlaces nacen vacíos y los aporta la gente (y alguien los valida antes de publicar).
 */
export const EMPTY_LEGAL_DATA: StoreLegalData = { companyName: '', nit: '', address: '', phone: '', supportEmail: '' };

export const EMPTY_POLICIES: StorePolicies = {
  terms: '',
  privacy: '',
  shipping: '',
  returns: '',
  warranty: '',
  rightOfWithdrawal: '',
  paymentReversal: '',
  pqr: '',
};

/** Ninguna regla de compra tiene valor por defecto: `null` = sin regla. */
export const DEFAULT_PURCHASE_RULES: StorePurchaseRules = { freeShippingFromCop: null, minimumOrderCop: null };

export const DEFAULT_MANUAL_PAYMENTS: StoreManualPayments = {
  bankTransfer: { isEnabled: false, bankName: '', accountNumber: '', holderName: '', instructions: '' },
  cashOnDelivery: { isEnabled: false, instructions: '' },
};

/**
 * PROPUESTA (ajustable): apariencia inicial, plantilla `essential` con los tokens vigentes del sistema y sin imágenes
 * (el mismo punto de partida que `DEFAULT_APPEARANCE` del front). No se inventan colores de marca.
 */
export const DEFAULT_APPEARANCE: StoreAppearance = {
  templateId: 'essential',
  layoutId: 'catalog_grid',
  colors: { primary: '#4f46e5', accent: null },
  fontPairId: 'system',
  radius: 'md',
  density: 'comfortable',
  sections: [
    { key: 'hero', enabled: true },
    { key: 'banners', enabled: false },
    { key: 'categories', enabled: true },
    { key: 'featured', enabled: true },
    { key: 'story', enabled: false },
    { key: 'how_it_works', enabled: false },
    { key: 'testimonials', enabled: false },
    { key: 'partners', enabled: false },
    { key: 'faq', enabled: false },
    { key: 'contact', enabled: true },
    { key: 'policies', enabled: true },
  ],
  content: {
    announcement: null,
    heroTitle: null,
    heroSubtitle: null,
    storyTitle: null,
    storyBody: null,
    steps: [],
    faq: [],
    testimonials: [],
    testimonialsConfirmed: false,
  },
  product: { showRelated: true },
  cart: { showSuggestions: true },
  heroVariant: 'template',
  listing: { defaultSort: 'popular' },
  partners: [],
  banners: [],
  logo: null,
  hero: null,
  story: null,
};
