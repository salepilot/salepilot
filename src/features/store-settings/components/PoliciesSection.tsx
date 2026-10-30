import React from 'react';
import { FormField, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { SETTINGS_SECTION_IDS } from '../api/storeSettings.constants';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import { StoreTextField } from './StoreTextField';

type PolicyName = 'shipping' | 'returns' | 'warranty' | 'rightOfWithdrawal';

const POLICIES: readonly { name: PolicyName; label: TranslationKey }[] = [
  { name: 'shipping', label: 'storeSettings.form.shipping' },
  { name: 'returns', label: 'storeSettings.form.returns' },
  { name: 'warranty', label: 'storeSettings.form.warranty' },
  { name: 'rightOfWithdrawal', label: 'storeSettings.form.withdrawal' },
];

interface PoliciesSectionProps {
  form: StoreSettingsFormState['form'];
}

/** Enlaces legales y las cuatro políticas que exige la tienda para publicar. */
export const PoliciesSection: React.FC<PoliciesSectionProps> = ({ form }) => {
  const { t } = useTranslation();
  const { errors } = form.formState;

  return (
    <div className="space-y-8">
      <section aria-labelledby="settings-links" className="space-y-4">
        <h2 id="settings-links" className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.form.linksSection')}
        </h2>
        <div className={RESPONSIVE_GRID.form}>
          <StoreTextField form={form} name="pqrChannelUrl" label="storeSettings.form.pqrUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
          <StoreTextField form={form} name="termsUrl" label="storeSettings.form.termsUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
          <StoreTextField form={form} name="privacyUrl" label="storeSettings.form.privacyUrl" placeholder="storeSettings.form.urlPlaceholder" required={false} />
        </div>
      </section>

      <section aria-labelledby={SETTINGS_SECTION_IDS.policies} className="space-y-4">
        <h2 id={SETTINGS_SECTION_IDS.policies} className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.form.policiesSection')}
        </h2>
        {POLICIES.map(({ name, label }) => (
          <FormField key={name} label={t(label)} error={errors[name]?.message} hint={t('storeSettings.form.policyHint')}>
            <Textarea id={name} rows={5} {...form.register(name)} />
          </FormField>
        ))}
      </section>
    </div>
  );
};
