import * as z from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';
import { CITY_FIELD } from '../hooks/departments.constants';
import { isColombiaDepartment, isMunicipalityOf } from '../hooks/colombia';

const PAYMENT_KINDS = ['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher'] as const;
const COLOMBIAN_MOBILE = /^(\+?57)?\s?3\d{9}$/;

type Translate = (key: TranslationKey) => string;

export const createCheckoutSchema = (t: Translate) =>
  z.object({
    fullName: z.string().trim().min(3, t('storefront.checkout.errFullName')),
    email: z.string().trim().email(t('storefront.checkout.errEmail')),
    phone: z.string().trim().regex(COLOMBIAN_MOBILE, t('storefront.checkout.errPhone')),
    addressLine: z.string().trim().min(5, t('storefront.checkout.errAddress')),
    department: z.string().refine((value: string): boolean => isColombiaDepartment(value), t('storefront.checkout.errDepartment')),
    city: z.string().min(1, t('storefront.checkout.errCity')),
    deliveryOptionId: z.string({ message: t('storefront.checkout.errDelivery') }).min(1, t('storefront.checkout.errDelivery')),
    paymentMethodKind: z.enum(PAYMENT_KINDS, { message: t('storefront.checkout.errPayment') }),
    acceptTerms: z.boolean().refine((accepted) => accepted, { message: t('storefront.checkout.errTerms') }),
    acceptDataProcessing: z.boolean().refine((accepted) => accepted, { message: t('storefront.checkout.errDataConsent') }),
  }).superRefine((values, context) => {
    if (isColombiaDepartment(values.department) && !isMunicipalityOf(values.department, values.city)) {
      context.addIssue({ code: 'custom', path: [CITY_FIELD], message: t('storefront.checkout.errCity') });
    }
  });

export type CheckoutFormValues = z.infer<ReturnType<typeof createCheckoutSchema>>;
export type FieldName = keyof CheckoutFormValues;

export const FIELD_ORDER: { name: FieldName; label: TranslationKey }[] = [
  { name: 'fullName', label: 'storefront.checkout.fullName' },
  { name: 'email', label: 'storefront.checkout.email' },
  { name: 'phone', label: 'storefront.checkout.phone' },
  { name: 'addressLine', label: 'storefront.checkout.addressLine' },
  { name: 'department', label: 'storefront.checkout.departmentLabel' },
  { name: 'city', label: 'storefront.checkout.cityLabel' },
  { name: 'deliveryOptionId', label: 'storefront.checkout.deliverySection' },
  { name: 'paymentMethodKind', label: 'storefront.checkout.paymentSection' },
  { name: 'acceptTerms', label: 'storefront.checkout.acceptPrefix' },
  { name: 'acceptDataProcessing', label: 'storefront.checkout.dataConsentPrefix' },
];
