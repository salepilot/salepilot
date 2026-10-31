import React from 'react';
import { Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { STORE_TEMPLATES } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';

/** Qué secciones del inicio se muestran. El orden lo fija la plantilla y las obligatorias no se apagan. */
export const SectionToggles: React.FC<{ form: SettingsForm }> = ({ form }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const template = STORE_TEMPLATES[appearance.templateId];
  const sectionsError = errors?.sections?.message ?? errors?.sections?.root?.message;

  const setEnabled = (key: string, enabled: boolean) =>
    update({ ...appearance, sections: appearance.sections.map((section) => (section.key === key ? { ...section, enabled } : section)) });

  return (
    <section aria-labelledby="appearance-sections" className="space-y-2">
      <div>
        <h3 id="appearance-sections" className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.appearanceSections.title')}
        </h3>
        <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceSections.hint')}</p>
      </div>
      <ul className="divide-y divide-[var(--color-border-subtle)]">
        {template.sections.map((definition) => {
          const current = appearance.sections.find((section) => section.key === definition.key);
          return (
            <li key={definition.key}>
              <Switch
                label={t(`storeSettings.appearanceSections.${definition.key}`)}
                {...(definition.required ? { description: t('storeSettings.appearanceSections.required') } : {})}
                checked={definition.required || current?.enabled === true}
                disabled={definition.required}
                onChange={(event) => setEnabled(definition.key, event.target.checked)}
              />
            </li>
          );
        })}
      </ul>
      {sectionsError && (
        <p role="alert" className="text-sm text-[var(--color-danger-text)]">
          {sectionsError}
        </p>
      )}
    </section>
  );
};
