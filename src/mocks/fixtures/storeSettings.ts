import { MOCK_TENANT_SLUG } from './jugueteria/constants';
import type { components } from '@/shared/api';
import { buildLegalDocuments, EXAMPLE_SELLER as BASE_EXAMPLE_SELLER, type LegalDocumentKey } from '@/shared/commerce/legal';
import { createStoreAppearanceFixture } from './storeAppearance';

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

/**
 * Pagos de ejemplo con todos los medios activos: las dos pasarelas conectadas en modo de prueba y los
 * dos métodos manuales habilitados. Así el checkout muestra tarjeta/PSE/Nequi, transferencia y contra
 * entrega, y «Mi tienda → Pagos» enseña los estados conectados, la verificación y los datos manuales.
 */
export const createStorePaymentsFixture = (): StorePaymentsState => {
  const verifiedAt = new Date().toISOString();
  return {
    providers: [
      { provider: 'wompi', status: 'connected', mode: 'test', keyHint: '…1234', lastVerifiedAt: verifiedAt },
      { provider: 'mercadopago', status: 'connected', mode: 'test', keyHint: '…7788', lastVerifiedAt: verifiedAt },
    ],
    manualMethods: {
      bankTransfer: {
        isEnabled: true,
        bankName: 'Bancolombia',
        accountNumber: '123-456789-01',
        holderName: 'La Juguetería S.A.S',
        instructions: 'Envía el comprobante al correo de la tienda para confirmar tu pedido.',
      },
      cashOnDelivery: {
        isEnabled: true,
        instructions: 'Pagas en efectivo cuando recibes el pedido.',
      },
    },
  };
};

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
  assistantChatStyle: 'modern',
  assistantAvatarUrl: null,
  legalReviewedDate: published ? INITIAL_REVIEW_DATE : null,
  appearance: createStoreAppearanceFixture(),
  publishedAppearance: createStoreAppearanceFixture(),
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
