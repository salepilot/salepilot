import { EXAMPLE_SELLER, buildLegalDocuments, type SellerLegalData } from '@/shared/commerce/legal';
import type { StorePolicyKey } from '../api/useStoreSettings';
import { POLICY_TEMPLATE_KEYS } from './policyCatalog.constants';
import type { StoreSettingsFormValues } from './storeSettingsForm';

const REQUIRED_SELLER_FIELDS = ['companyName', 'nit', 'address', 'phone', 'supportEmail'] as const;

/** Los datos mínimos del vendedor para que una plantilla no salga con datos de ejemplo. */
export const hasRequiredSellerData = (values: StoreSettingsFormValues): boolean =>
  REQUIRED_SELLER_FIELDS.every((field) => values[field].trim() !== '');

/**
 * Genera el texto de partida de un documento con los datos que la persona ya escribió en «Mi tienda».
 * Es una plantilla editable, no un texto legal definitivo: la persona debe revisarla y adaptarla.
 */
export const buildPolicyTemplate = (key: StorePolicyKey, values: StoreSettingsFormValues): string => {
  if (!hasRequiredSellerData(values)) return '';
  const legalName = values.companyName.trim();
  const nit = values.nit.trim();
  const address = values.address.trim();
  const phone = values.phone.trim();
  const supportEmail = values.supportEmail.trim();

  const seller: SellerLegalData = {
    ...EXAMPLE_SELLER,
    isExample: false,
    legalName,
    tradeName: legalName,
    nit,
    address,
    // El formulario guarda la dirección completa en un solo campo: no se inventan ciudad ni departamento.
    city: '',
    department: '',
    phone,
    supportEmail,
    pqrEmail: supportEmail,
    taxRegime: values.taxRegime,
    legalReviewedDate: values.legalReviewedDate === '' ? null : values.legalReviewedDate,
  };

  const document = buildLegalDocuments(seller).find((item) => item.key === POLICY_TEMPLATE_KEYS[key]);
  return document ? document.paragraphs.join('\n\n') : '';
};
