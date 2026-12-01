import * as z from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';
import { STORE_TABS, type StoreTab } from '../api/storeSettings.constants';
import type { StoreSettings, StoreSettingsUpdate } from '../api/useStoreSettings';
import { createAppearanceFormSchema } from './appearanceForm';

type Translate = (key: TranslationKey) => string;

const HTTP_URL = /^https?:\/\/\S+$/i;
const NIT = /^[\d.\-\s]{7,16}$/;
const PHONE = /^\+?[\d\s()-]{7,20}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Límite del contrato para cada documento de políticas. */
export const POLICY_MAX_LENGTH = 8000;

export const todayIso = (): string => new Date().toISOString().slice(0, 10);

export const createStoreSettingsSchema = (t: Translate) => {
  const optionalUrl = z.string().trim().refine((value) => value === '' || HTTP_URL.test(value), t('storeSettings.form.errUrl'));
  const policy = z.string().max(POLICY_MAX_LENGTH, t('storeSettings.form.errPolicyLength'));
  return z.object({
    companyName: z.string().trim().min(2, t('storeSettings.form.errCompanyName')),
    nit: z.string().trim().regex(NIT, t('storeSettings.form.errNit')),
    address: z.string().trim().min(5, t('storeSettings.form.errAddress')),
    phone: z.string().trim().regex(PHONE, t('storeSettings.form.errPhone')),
    supportEmail: z.string().trim().email(t('storeSettings.form.errEmail')),
    taxRegime: z.enum(['no_responsible_iva', 'responsible_iva', 'simple_regime']),
    rutFileName: z.string().trim(),
    rutFileUrl: z.string().optional(),
    pqrChannelUrl: optionalUrl,
    termsUrl: optionalUrl,
    privacyUrl: optionalUrl,
    terms: policy,
    privacy: policy,
    shipping: policy,
    returns: policy,
    warranty: policy,
    rightOfWithdrawal: policy,
    paymentReversal: policy,
    pqr: policy,
    assistantEnabled: z.boolean(),
    assistantDisplayName: z.string().trim().max(40, t('storeSettings.form.errAssistantName')),
    assistantWelcomeMessage: z.string().trim().max(160, t('storeSettings.form.errAssistantWelcome')),
    assistantChatStyle: z.enum(['classic', 'modern']),
    assistantAvatarUrl: z.string(),
    appearance: createAppearanceFormSchema(t),
    legalReviewedDate: z
      .string()
      .refine((value) => value === '' || ISO_DATE.test(value), t('storeSettings.form.errReviewDate'))
      .refine((value) => value === '' || value <= todayIso(), t('storeSettings.form.errReviewDateFuture')),
  });
};

export type StoreSettingsFormValues = z.infer<ReturnType<typeof createStoreSettingsSchema>>;

/** Pestaña donde vive cada campo; sirve para llevar a la persona al primer error al guardar. */
export const FIELD_TAB: Record<string, StoreTab> = {
  companyName: STORE_TABS.legal,
  nit: STORE_TABS.legal,
  address: STORE_TABS.legal,
  phone: STORE_TABS.legal,
  supportEmail: STORE_TABS.legal,
  taxRegime: STORE_TABS.legal,
  rutFileName: STORE_TABS.legal,
  rutFileUrl: STORE_TABS.legal,
  legalReviewedDate: STORE_TABS.legal,
  assistantEnabled: STORE_TABS.purchase,
  assistantDisplayName: STORE_TABS.purchase,
  assistantWelcomeMessage: STORE_TABS.purchase,
  assistantChatStyle: STORE_TABS.purchase,
  assistantAvatarUrl: STORE_TABS.purchase,
  appearance: STORE_TABS.appearance,
  pqrChannelUrl: STORE_TABS.policies,
  termsUrl: STORE_TABS.policies,
  privacyUrl: STORE_TABS.policies,
  terms: STORE_TABS.policies,
  privacy: STORE_TABS.policies,
  shipping: STORE_TABS.policies,
  returns: STORE_TABS.policies,
  warranty: STORE_TABS.policies,
  rightOfWithdrawal: STORE_TABS.policies,
  paymentReversal: STORE_TABS.policies,
  pqr: STORE_TABS.policies,
};

export const toFormValues = (settings: StoreSettings): StoreSettingsFormValues => ({
  ...settings.legalData,
  taxRegime: settings.legalData.taxRegime ?? 'no_responsible_iva',
  rutFileName: settings.legalData.rutFileName ?? '',
  rutFileUrl: settings.legalData.rutFileUrl ?? '',
  pqrChannelUrl: settings.pqrChannelUrl,
  termsUrl: settings.termsUrl,
  privacyUrl: settings.privacyUrl,
  ...settings.policies,
  assistantEnabled: settings.assistantEnabled,
  assistantDisplayName: settings.assistantDisplayName ?? '',
  assistantWelcomeMessage: settings.assistantWelcomeMessage ?? '',
  assistantChatStyle: settings.assistantChatStyle ?? 'classic',
  assistantAvatarUrl: settings.assistantAvatarUrl ?? '',
  appearance: settings.appearance,
  legalReviewedDate: settings.legalReviewedDate ?? '',
});

export const toUpdate = (values: StoreSettingsFormValues, version: number, policiesVersion?: number): StoreSettingsUpdate => {
  const legalData: StoreSettingsUpdate['legalData'] = {
    companyName: values.companyName,
    nit: values.nit,
    address: values.address,
    phone: values.phone,
    supportEmail: values.supportEmail,
    taxRegime: values.taxRegime,
    rutFileName: values.rutFileName,
    rutFileUrl: values.rutFileUrl,
  };
  return {
    version,
    // Con ella, el servidor rechaza devolver el texto anterior de un documento que otra persona ya publicó.
    ...(policiesVersion !== undefined ? { policiesVersion } : {}),
    legalData,
    policies: {
      terms: values.terms,
      privacy: values.privacy,
      shipping: values.shipping,
      returns: values.returns,
      warranty: values.warranty,
      rightOfWithdrawal: values.rightOfWithdrawal,
      paymentReversal: values.paymentReversal,
      pqr: values.pqr,
    },
    pqrChannelUrl: values.pqrChannelUrl,
    termsUrl: values.termsUrl,
    privacyUrl: values.privacyUrl,
    assistantEnabled: values.assistantEnabled,
    assistantDisplayName: values.assistantDisplayName.trim() ? values.assistantDisplayName.trim() : null,
    assistantWelcomeMessage: values.assistantWelcomeMessage.trim() ? values.assistantWelcomeMessage.trim() : null,
    assistantChatStyle: values.assistantChatStyle,
    assistantAvatarUrl: values.assistantAvatarUrl.trim() ? values.assistantAvatarUrl.trim() : null,
    appearance: values.appearance,
    legalReviewedDate: values.legalReviewedDate === '' ? null : values.legalReviewedDate,
  };
};
