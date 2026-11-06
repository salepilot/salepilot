import React from 'react';
import { useWatch } from 'react-hook-form';
import { FormField, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import { useSingleOpen } from '../hooks/useSingleOpen';
import { SettingsDisclosure } from './SettingsDisclosure';
import { StoreTextField } from './StoreTextField';

type PolicyName =
  | 'terms'
  | 'privacy'
  | 'shipping'
  | 'returns'
  | 'warranty'
  | 'rightOfWithdrawal'
  | 'paymentReversal'
  | 'pqr';
type PolicyRow = 'links' | PolicyName;

const POLICIES: readonly { name: PolicyName; label: TranslationKey }[] = [
  { name: 'terms', label: 'storeSettings.form.terms' },
  { name: 'privacy', label: 'storeSettings.form.privacy' },
  { name: 'shipping', label: 'storeSettings.form.shipping' },
  { name: 'returns', label: 'storeSettings.form.returns' },
  { name: 'warranty', label: 'storeSettings.form.warranty' },
  { name: 'rightOfWithdrawal', label: 'storeSettings.form.withdrawal' },
  { name: 'paymentReversal', label: 'storeSettings.form.paymentReversal' },
  { name: 'pqr', label: 'storeSettings.form.pqr' },
];
const LINK_FIELDS = ['pqrChannelUrl', 'termsUrl', 'privacyUrl'] as const;

interface PoliciesSectionProps {
  form: StoreSettingsFormState['form'];
}

/** Enlaces externos y los ocho documentos que la tienda publica, cada uno en su fila plegable. */
export const PoliciesSection: React.FC<PoliciesSectionProps> = ({ form }) => {
  const { t } = useTranslation();
  const { errors } = form.formState;
  const values = useWatch({ control: form.control });
  const linksFilled = LINK_FIELDS.filter((field) => (values[field] ?? '').trim()).length;
  const firstEmpty = POLICIES.find(({ name }) => !(values[name] ?? '').trim());
  // Arranca abierta la primera política que falta; si todas están completas, todas cerradas.
  const { openId, toggle } = useSingleOpen<PolicyRow>(firstEmpty ? firstEmpty.name : null);
  const errorLabel = t('storeSettings.form.sectionHasErrors');
  const linksHasErrors = LINK_FIELDS.some((field) => errors[field]);

  return (
    <div>
      <p className="pb-2 text-xs text-[var(--color-text-muted)]">
        {t('storeSettings.form.policyHint')} {t('storeSettings.form.policyCount', { count: POLICIES.length })}
      </p>

      {POLICIES.map(({ name, label }) => (
        <SettingsDisclosure
          key={name}
          headingLevel={2}
          title={t(label)}
          summary={(values[name] ?? '').trim() ? t('storeSettings.form.summaryFilled') : t('storeSettings.form.summaryEmpty')}
          isOpen={openId === name || Boolean(errors[name])}
          onToggle={() => toggle(name)}
          hasErrors={Boolean(errors[name])}
          errorLabel={errorLabel}
        >
          <div className="[&_label]:sr-only">
            <FormField label={t(label)} error={errors[name]?.message}>
              <Textarea id={name} rows={5} {...form.register(name)} />
            </FormField>
          </div>
        </SettingsDisclosure>
      ))}

      <SettingsDisclosure
        headingLevel={2}
        title={t('storeSettings.form.linksSection')}
        summary={t('storeSettings.form.summaryLinks', { count: linksFilled })}
        isOpen={openId === 'links' || linksHasErrors}
        onToggle={() => toggle('links')}
        hasErrors={linksHasErrors}
        errorLabel={errorLabel}
      >
        <div className={RESPONSIVE_GRID.form}>
          <StoreTextField form={form} name="pqrChannelUrl" label="storeSettings.form.pqrUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
          <StoreTextField form={form} name="termsUrl" label="storeSettings.form.termsUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
          <StoreTextField form={form} name="privacyUrl" label="storeSettings.form.privacyUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
        </div>
      </SettingsDisclosure>
    </div>
  );
};
