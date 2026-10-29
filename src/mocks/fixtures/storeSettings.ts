import { MOCK_TENANT_SLUG } from './jugueteria/constants';
import type { components } from '@/shared/api';
import { buildLegalDocuments, EXAMPLE_SELLER, type LegalDocumentKey } from '@/shared/commerce/legal';

export type StoreSettingsState = Omit<components['schemas']['StoreSettings'], 'readiness' | 'publicUrl'>;

const policyText = (key: LegalDocumentKey): string =>
  buildLegalDocuments(EXAMPLE_SELLER)
    .find((doc) => doc.key === key)
    ?.paragraphs.join('\n\n') ?? '';

/**
 * Estado inicial de "Mi tienda" para los mocks: datos de EJEMPLO (src/shared/commerce/legal.ts),
 * en borrador y sin revisión legal, para que el bloqueo de publicación sea visible en desarrollo.
 */
export const createStoreSettingsFixture = (): StoreSettingsState => ({
  status: 'draft',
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
    shipping: policyText('shipping'),
    returns: policyText('returns'),
    warranty: policyText('warranty'),
    rightOfWithdrawal: policyText('withdrawal'),
  },
  pqrChannelUrl: 'https://ejemplo.com.co/pqr',
  termsUrl: 'https://ejemplo.com.co/terminos',
  privacyUrl: 'https://ejemplo.com.co/privacidad',
  assistantEnabled: true,
  legalReviewedDate: null,
});
