import type { components } from '@/shared/api';
import { mapToMoney } from '@/shared/commerce/mappers';
import type { ProductSummary } from '@/shared/commerce/types';
import { DEFAULT_APPEARANCE } from '@/shared/storefront-theme';

type StoreConfig = components['schemas']['StoreConfig'];

/**
 * Configuración de tienda de muestra para los organismos que la leen (pie, aviso legal).
 * Datos de ejemplo del catálogo de componentes, no del negocio real: los textos legales de un
 * negocio los aporta la gente. Sin enlaces a sitios externos.
 */
export const DS_SAMPLE_STORE_CONFIG: StoreConfig = {
  businessName: 'Tienda de muestra',
  currency: 'COP',
  policies: {
    terms: 'Términos y condiciones de muestra.',
    privacy: 'Aviso de privacidad de muestra.',
    shipping: 'Envíos nacionales en 2 a 5 días hábiles.',
    returns: 'Devoluciones dentro de los primeros 30 días.',
    warranty: 'Garantía por defectos de fábrica.',
    rightOfWithdrawal: 'Derecho de retracto según la normativa vigente.',
    paymentReversal: 'Reversión del pago según la normativa vigente.',
    pqr: 'Peticiones, quejas y reclamos de muestra.',
  },
  policiesVersion: 1,
  policiesUpdatedAt: '2026-11-05T15:00:00Z',
  legalData: {
    companyName: 'Tienda de muestra S.A.S.',
    nit: '900.000.000-0',
    address: 'Calle de muestra 123',
    phone: '+576010000000',
    supportEmail: 'atencion@ejemplo.co',
  },
  pqrChannelUrl: '',
  termsUrl: '',
  privacyUrl: '',
  assistant: { enabled: true },
  appearance: DEFAULT_APPEARANCE,
};

export const DS_SAMPLE_CATEGORIES = [
  { id: 'ds-cat-1', name: 'Camisetas', slug: 'camisetas' },
  { id: 'ds-cat-2', name: 'Gorras', slug: 'gorras' },
  { id: 'ds-cat-3', name: 'Accesorios', slug: 'accesorios' },
];

export const DS_SAMPLE_ACTIVE_CATEGORY = 'camisetas';

const sampleProduct = (id: string, name: string, priceCop: number, previousPriceCop: number | null, isAvailable: boolean): ProductSummary => ({
  id,
  name,
  slug: id,
  priceCop,
  price: mapToMoney(priceCop),
  previousPriceCop,
  ...(previousPriceCop ? { previousPrice: mapToMoney(previousPriceCop) } : {}),
  isAvailable,
  imageUrl: '',
});

export const DS_SAMPLE_PRODUCTS: ProductSummary[] = [
  sampleProduct('ds-prod-1', 'Camiseta estampada', 45000, null, true),
  sampleProduct('ds-prod-2', 'Gorra de lana', 32000, 40000, true),
  sampleProduct('ds-prod-3', 'Mochila urbana', 89000, null, false),
];

export const DS_SAMPLE_CART_COUNT = 2;
export const DS_SAMPLE_PAYMENT_PLAN = 'pro';
