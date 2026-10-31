import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { OptionCardGroup, type OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import { STORE_TEMPLATE_IDS, createAppearanceForTemplate } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';

const GROUP_NAME = 'appearance-template';

/** Galería de las tres plantillas. Cambiar de plantilla conserva colores, fuente, textos e imágenes. */
export const TemplatePicker: React.FC<{ form: SettingsForm }> = ({ form }) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);

  const options: OptionCard[] = STORE_TEMPLATE_IDS.map((id) => ({
    id: `${GROUP_NAME}-${id}`,
    value: id,
    title: t(`storeSettings.appearanceTemplate.${id}Name`),
    description: t(`storeSettings.appearanceTemplate.${id}Description`),
  }));

  return (
    <OptionCardGroup
      name={GROUP_NAME}
      legend={t('storeSettings.appearanceTemplate.legend')}
      options={options}
      selectedValue={appearance.templateId}
      onSelect={(value) => {
        const id = STORE_TEMPLATE_IDS.find((candidate) => candidate === value);
        if (id && id !== appearance.templateId) update(createAppearanceForTemplate(id, appearance));
      }}
      emptyMessage={t('storeSettings.appearanceTemplate.empty')}
      loadingMessage={t('storeSettings.appearanceTemplate.loading')}
    />
  );
};
