import React from 'react';
import { SegmentedControl, type SegmentedOption } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { OptionCardGroup, type OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import {
  STORE_DENSITIES,
  STORE_FONT_PAIR_IDS,
  STORE_RADII,
  type StoreDensity,
  type StoreRadius,
} from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';

const FONT_GROUP = 'appearance-font';

const RADIUS_LABELS = {
  none: 'storeSettings.appearanceShape.radiusNone',
  sm: 'storeSettings.appearanceShape.radiusSm',
  md: 'storeSettings.appearanceShape.radiusMd',
  lg: 'storeSettings.appearanceShape.radiusLg',
} as const;

const DENSITY_LABELS = {
  compact: 'storeSettings.appearanceShape.densityCompact',
  comfortable: 'storeSettings.appearanceShape.densityComfortable',
} as const;

/** Par tipográfico de una lista cerrada, y forma (esquinas) y densidad del inicio. */
export const FontAndShapeFields: React.FC<{ form: SettingsForm }> = ({ form }) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);

  const fonts: OptionCard[] = STORE_FONT_PAIR_IDS.map((id) => ({
    id: `${FONT_GROUP}-${id}`,
    value: id,
    title: t(`storeSettings.appearanceFonts.${id}Name`),
    description: t(`storeSettings.appearanceFonts.${id}Description`),
  }));
  const radii: SegmentedOption<StoreRadius>[] = STORE_RADII.map((value) => ({ value, label: t(RADIUS_LABELS[value]) }));
  const densities: SegmentedOption<StoreDensity>[] = STORE_DENSITIES.map((value) => ({ value, label: t(DENSITY_LABELS[value]) }));

  return (
    <div className="space-y-6">
      <OptionCardGroup
        name={FONT_GROUP}
        legend={t('storeSettings.appearanceFonts.legend')}
        options={fonts}
        selectedValue={appearance.fontPairId}
        onSelect={(value) => {
          const fontPairId = STORE_FONT_PAIR_IDS.find((candidate) => candidate === value);
          if (fontPairId) update({ ...appearance, fontPairId });
        }}
        emptyMessage={t('storeSettings.appearanceTemplate.empty')}
        loadingMessage={t('storeSettings.appearanceTemplate.loading')}
      />

      <section aria-labelledby="appearance-shape" className="space-y-4">
        <h3 id="appearance-shape" className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.appearanceShape.title')}
        </h3>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <SegmentedControl
            label={t('storeSettings.appearanceShape.radius')}
            options={radii}
            value={appearance.radius}
            onChange={(radius) => update({ ...appearance, radius })}
          />
          <SegmentedControl
            label={t('storeSettings.appearanceShape.density')}
            options={densities}
            value={appearance.density}
            onChange={(density) => update({ ...appearance, density })}
          />
        </div>
      </section>
    </div>
  );
};
