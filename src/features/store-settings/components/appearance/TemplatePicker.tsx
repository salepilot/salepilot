import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Dialog, Icon } from '@/shared/ui';
import { OptionCardGroup, type OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import {
  ACTIVE_STOREFRONT_LAYOUT_IDS,
  createAppearanceForLayout,
  type StorefrontLayoutId,
} from '@/shared/storefront-theme';
import type { StoreSettings } from '../../api/useStoreSettings';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { isSameAppearance } from '../../model/appearanceForm';
import { LayoutThumbnail } from './LayoutThumbnail';

const GROUP_NAME = 'appearance-template';

/** Galería de estructuras de la tienda: miniatura, nombre y descripción de cada una. */
export const TemplatePicker: React.FC<{ form: SettingsForm; publishedAppearance: StoreSettings['publishedAppearance'] }> = ({ form, publishedAppearance }) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);
  const [pendingId, setPendingId] = useState<StorefrontLayoutId | null>(null);
  // Solo se pide confirmar cuando el cambio pisaría ajustes que aún no se publicaron.
  const hasUnpublishedChanges = !isSameAppearance(appearance, publishedAppearance);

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
          if (!id || id === appearance.layoutId) return;
          if (hasUnpublishedChanges) setPendingId(id);
          else update(createAppearanceForLayout(id, appearance));
        }}
        emptyMessage={t('storeSettings.appearanceTemplate.empty')}
        loadingMessage={t('storeSettings.appearanceTemplate.loading')}
      />
      {!appearance.layoutId && <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceTemplate.legacyHint')}</p>}

      <Dialog
        isOpen={pendingId !== null}
        onClose={() => setPendingId(null)}
        title={t('storeSettings.appearance.templateChangeTitle')}
        description={t('storeSettings.appearance.templateChangeMessage')}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            className="flex-1"
            onClick={() => {
              if (pendingId) update(createAppearanceForLayout(pendingId, appearance));
              setPendingId(null);
            }}
          >
            <Icon name="LayoutTemplate" size={16} />
            <span>{t('storeSettings.appearance.templateChangeConfirm')}</span>
          </Button>
          <Button type="button" variant="secondary" className="flex-1" onClick={() => setPendingId(null)}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.appearance.cancel')}</span>
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
