import React from 'react';
import { FormField, Input, Select, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { CONTENT_LIMITS, STORE_LISTING_SORTS, type StoreAppearance } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { toNullableText } from '../../model/appearanceForm';

const SORT_LABELS = {
  popular: 'storefront.sort.popular',
  newest: 'storefront.sort.newest',
  price_asc: 'storefront.sort.priceAsc',
  price_desc: 'storefront.sort.priceDesc',
} as const;

const isListingSort = (value: string): value is StoreAppearance['listing']['defaultSort'] => STORE_LISTING_SORTS.some((sort) => sort === value);

/** Qué parte se muestra: el asistente separa el anuncio (portada y mensaje) de las opciones de compra. */
export type GlobalPart = 'all' | 'announcement' | 'purchase';

/**
 * Lo que aplica a toda la tienda: el anuncio de la franja superior y las opciones curadas de la ficha.
 * Cabecera, pie, precio, variantes, aviso legal y retracto no se configuran aquí: son fijos.
 */
export const GlobalFields: React.FC<{ form: SettingsForm; part?: GlobalPart }> = ({ form, part = 'all' }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const announcement = appearance.content.announcement ?? '';
  // Con plantilla OS 2.0, los relacionados viven en la sección `product_related` de la ficha.
  const hasProductTemplate = Boolean(appearance.document?.templates.product);

  return (
    <div className="space-y-6 pt-4">
      {part !== 'purchase' && (
        <>
      <FormField
        label={t('storeSettings.appearanceGlobal.announcementLabel')}
        hint={`${t('storeSettings.appearanceGlobal.announcementHint')} ${t('storeSettings.appearanceGlobal.announcementCount', { count: announcement.length, max: CONTENT_LIMITS.announcement })}`}
        error={errors?.content?.announcement?.message}
      >
        <Input
          value={announcement}
          maxLength={CONTENT_LIMITS.announcement}
          onChange={(event) =>
            update({ ...appearance, content: { ...appearance.content, announcement: toNullableText(event.target.value) } })
          }
        />
      </FormField>
        </>
      )}

      {part !== 'announcement' && (
        <>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-[var(--color-text)]">{t('storeSettings.appearanceGlobal.productTitle')}</legend>
        {hasProductTemplate ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceGlobal.showRelatedManaged')}</p>
        ) : (
          <Switch
            label={t('storeSettings.appearanceGlobal.showRelated')}
            description={t('storeSettings.appearanceGlobal.showRelatedHint')}
            checked={appearance.product.showRelated}
            onChange={(event) => update({ ...appearance, product: { ...appearance.product, showRelated: event.target.checked } })}
          />
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-[var(--color-text)]">{t('storeSettings.appearanceGlobal.catalogTitle')}</legend>
        <FormField label={t('storeSettings.appearanceGlobal.defaultSort')} hint={t('storeSettings.appearanceGlobal.defaultSortHint')}>
          <Select
            value={appearance.listing.defaultSort}
            options={STORE_LISTING_SORTS.map((value) => ({ value, label: t(SORT_LABELS[value]) }))}
            onChange={(event) => {
              const defaultSort = event.target.value;
              if (isListingSort(defaultSort)) update({ ...appearance, listing: { defaultSort } });
            }}
          />
        </FormField>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-[var(--color-text)]">{t('storeSettings.appearanceGlobal.cartTitle')}</legend>
        <Switch
          label={t('storeSettings.appearanceGlobal.showSuggestions')}
          description={t('storeSettings.appearanceGlobal.showSuggestionsHint')}
          checked={appearance.cart.showSuggestions}
          onChange={(event) => update({ ...appearance, cart: { ...appearance.cart, showSuggestions: event.target.checked } })}
        />
      </fieldset>
        </>
      )}
    </div>
  );
};
