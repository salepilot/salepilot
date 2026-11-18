import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Dialog, Icon, SectorSuggestion } from '@/shared/ui';
import { SECTOR_PRESETS, useBusinessSector } from '@/shared/sectors';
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
  const { data: sector } = useBusinessSector();
  // Solo se pide confirmar cuando el cambio pisaría ajustes que aún no se publicaron.
  const hasUnpublishedChanges = !isSameAppearance(appearance, publishedAppearance);

  const options: OptionCard[] = ACTIVE_STOREFRONT_LAYOUT_IDS.map((id) => ({
    id: `${GROUP_NAME}-${id}`,
    value: id,
    title: t(`storeSettings.appearanceTemplate.${id}Name`),
    description: t(`storeSettings.appearanceTemplate.${id}Description`),
    preview: <LayoutThumbnail layoutId={id} />,
  }));

  const selectLayout = (id: StorefrontLayoutId) => {
    if (id === appearance.layoutId) return;
    if (hasUnpublishedChanges) setPendingId(id);
    else update(createAppearanceForLayout(id, appearance));
  };

  // «Otro» no trae valores propios; si la estructura ya es la sugerida no hay nada que ofrecer.
  const preset = sector && sector !== 'other' ? SECTOR_PRESETS[sector] : null;
  const suggestedLayout = preset && preset.storeLayoutId !== appearance.layoutId ? preset.storeLayoutId : null;

  return (
    <div className="space-y-4">
      {sector && preset && suggestedLayout && (
        <SectorSuggestion
          sector={sector}
          surface="store"
          sectorName={t(preset.name)}
          summary={t('sectors.suggestion.storeSummary', { layout: t(`storeSettings.appearanceTemplate.${suggestedLayout}Name`) })}
          onApply={() => selectLayout(suggestedLayout)}
        />
      )}
      <OptionCardGroup
        name={GROUP_NAME}
        legend={t('storeSettings.appearanceTemplate.legend')}
        options={options}
        selectedValue={appearance.layoutId}
        onSelect={(value) => {
          const id = ACTIVE_STOREFRONT_LAYOUT_IDS.find((candidate) => candidate === value);
          if (id) selectLayout(id);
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
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button type="button" variant="secondary" onClick={() => setPendingId(null)}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.appearance.cancel')}</span>
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (pendingId) update(createAppearanceForLayout(pendingId, appearance));
              setPendingId(null);
            }}
          >
            <Icon name="LayoutTemplate" size={16} />
            <span>{t('storeSettings.appearance.templateChangeConfirm')}</span>
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
