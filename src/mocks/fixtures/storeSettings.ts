import { MOCK_TENANT_SLUG } from './jugueteria/constants';
import type { components } from '@/shared/api';
import { DEFAULT_APPEARANCE } from '@/shared/storefront-theme';
import { buildLegalDocuments, EXAMPLE_SELLER as BASE_EXAMPLE_SELLER, type LegalDocumentKey } from '@/shared/commerce/legal';

export type StoreSettingsState = Omit<components['schemas']['StoreSettings'], 'readiness' | 'publicUrl'>;

/**
 * La tienda de ejemplo arranca publicada y con la revisión legal registrada: un usuario puede abrirla y
 * recorrerla en desarrollo, y Playwright puede navegar sus rutas sin `?mock=storevisible`.
 * Los escenarios que necesitan el flujo de publicación usan `{ published: false }`.
 */
const INITIAL_REVIEW_DATE = '2026-11-05';

/** Datos de EJEMPLO con el nombre de la tienda mock: siguen siendo de ejemplo (isExample) y sin revisión legal. */
const EXAMPLE_SELLER = { ...BASE_EXAMPLE_SELLER, legalName: 'La Juguetería S.A.S.', tradeName: 'La Juguetería' };

const policyText = (key: LegalDocumentKey): string =>
  buildLegalDocuments(EXAMPLE_SELLER)
    .find((doc) => doc.key === key)
    ?.paragraphs.join('\n\n') ?? '';

/**
 * Estado inicial de "Mi tienda" para los mocks: datos de EJEMPLO (src/shared/commerce/legal.ts),
 * en borrador y sin revisión legal, para que el bloqueo de publicación sea visible en desarrollo.
 */
export type StorePaymentsState = Omit<components['schemas']['StorePaymentSettings'], 'webhookUrl'>;

/** Pagos de EJEMPLO: ninguna pasarela conectada y solo contra entrega activo, como en el estado inicial del mock. */
export const createStorePaymentsFixture = (): StorePaymentsState => ({
  providers: [
    { provider: 'wompi', status: 'not_connected', mode: null, keyHint: null, lastVerifiedAt: null },
    { provider: 'mercadopago', status: 'not_connected', mode: null, keyHint: null, lastVerifiedAt: null },
  ],
  manualMethods: {
    bankTransfer: { isEnabled: false, bankName: '', accountNumber: '', holderName: '', instructions: '' },
    cashOnDelivery: { isEnabled: true, instructions: '' },
  },
});

export interface StoreSettingsFixtureOptions {
  /** `false` deja la tienda en borrador y sin revisión legal para probar el flujo de publicación. */
  published?: boolean;
}

export const createStoreSettingsFixture = ({ published = true }: StoreSettingsFixtureOptions = {}): StoreSettingsState => ({
  status: published ? 'published' : 'draft',
  suspendedReason: null,
  slug: MOCK_TENANT_SLUG,
  version: 1,
  legalData: {
    companyName: EXAMPLE_SELLER.legalName,
    nit: EXAMPLE_SELLER.nit,
    address: `${EXAMPLE_SELLER.address}, ${EXAMPLE_SELLER.city}`,
    phone: EXAMPLE_SELLER.phone,
    supportEmail: EXAMPLE_SELLER.supportEmail,
  },
  policies: {
    terms: policyText('terms'),
    privacy: policyText('privacy'),
    shipping: policyText('shipping'),
    returns: policyText('returns'),
    warranty: policyText('warranty'),
    rightOfWithdrawal: policyText('withdrawal'),
    paymentReversal: policyText('paymentReversal'),
    pqr: policyText('pqr'),
  },
  policiesVersion: 1,
  policiesUpdatedAt: new Date().toISOString(),
  pqrChannelUrl: 'https://ejemplo.com.co/pqr',
  termsUrl: 'https://ejemplo.com.co/terminos',
  privacyUrl: 'https://ejemplo.com.co/privacidad',
  assistantEnabled: true,
  assistantDisplayName: 'Sofía',
  assistantWelcomeMessage: 'Hola, soy Sofía. Te ayudo a elegir el regalo perfecto.',
  legalReviewedDate: published ? INITIAL_REVIEW_DATE : null,
  appearance: DEFAULT_APPEARANCE,
  publishedAppearance: DEFAULT_APPEARANCE,
});

export type StorePolicyVersionSnapshot = components['schemas']['StorePolicyVersion'] & {
  policies: components['schemas']['StorePolicies'];
};

/** Primera versión publicada de las políticas de la tienda de ejemplo. */
export const createStorePolicyVersionsFixture = (
  policies: components['schemas']['StorePolicies'],
): StorePolicyVersionSnapshot[] => [
  {
    id: 'polv_0001',
    version: 1,
    publishedAt: new Date().toISOString(),
    publishedByName: 'Carlos Mendoza',
    isCurrent: true,
    policies,
  },
];
