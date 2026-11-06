import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { OptionCardGroup, type OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import { ACTIVE_STOREFRONT_LAYOUT_IDS, createAppearanceForLayout } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { LayoutThumbnail } from './LayoutThumbnail';

const GROUP_NAME = 'appearance-template';

/** Galería de estructuras de la tienda: miniatura, nombre y descripción de cada una. */
export const TemplatePicker: React.FC<{ form: SettingsForm }> = ({ form }) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);

  const options: OptionCard[] = ACTIVE_STOREFRONT_LAYOUT_IDS.map((id) => ({
    id: `${GROUP_NAME}-${id}`,
    value: id,
    title: t(`storeSettings.appearanceTemplate.${id}Name`),
    description: t(`storeSettings.appearanceTemplate.${id}Description`),
    preview: <LayoutThumbnail layoutId={id} />,
  }));

  return (
    <div className="space-y-4">
      <OptionCardGroup
        name={GROUP_NAME}
        legend={t('storeSettings.appearanceTemplate.legend')}
        options={options}
        selectedValue={appearance.layoutId}
        onSelect={(value) => {
          const id = ACTIVE_STOREFRONT_LAYOUT_IDS.find((candidate) => candidate === value);
          if (id && id !== appearance.layoutId) update(createAppearanceForLayout(id, appearance));
        }}
        emptyMessage={t('storeSettings.appearanceTemplate.empty')}
        loadingMessage={t('storeSettings.appearanceTemplate.loading')}
      />
      {!appearance.layoutId && <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceTemplate.legacyHint')}</p>}
    </div>
  );
};
