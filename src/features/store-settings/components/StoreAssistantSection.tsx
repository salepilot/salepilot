import React from 'react';
import { Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';

export const StoreAssistantSection: React.FC<{ form: StoreSettingsFormState['form'] }> = ({ form }) => {
  const { t } = useTranslation();
  const assistantEnabled = form.watch('assistantEnabled');

  return (
    <section aria-labelledby="store-assistant-title" className="space-y-4">
      <div className="space-y-1">
        <h2 id="store-assistant-title" className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.form.purchaseExperienceSection')}
        </h2>
      </div>
      <Switch
        label={t('storeSettings.form.assistant')}
        description={t('storeSettings.form.assistantHint')}
        checked={assistantEnabled}
        {...form.register('assistantEnabled')}
      />
    </section>
  );
};
