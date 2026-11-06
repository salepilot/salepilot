import React from 'react';
import { FormField, Input, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { CONTENT_LIMITS } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { toNullableText } from '../../model/appearanceForm';

/**
 * Lo que aplica a toda la tienda: el anuncio de la franja superior y las opciones curadas de la ficha.
 * Cabecera, pie, precio, variantes, aviso legal y retracto no se configuran aquí: son fijos.
 */
export const GlobalFields: React.FC<{ form: SettingsForm }> = ({ form }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const announcement = appearance.content.announcement ?? '';

  return (
    <div className="space-y-6 pt-4">
      <FormField
        label={t('storeSettings.appearanceGlobal.announcementLabel')}
        hint={t('storeSettings.appearanceGlobal.announcementHint')}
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
      <p className="-mt-4 text-xs text-[var(--color-text-muted)]">
        {t('storeSettings.appearanceGlobal.announcementCount', { count: announcement.length, max: CONTENT_LIMITS.announcement })}
      </p>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-[var(--color-text)]">{t('storeSettings.appearanceGlobal.productTitle')}</legend>
        <Switch
          label={t('storeSettings.appearanceGlobal.showRelated')}
          description={t('storeSettings.appearanceGlobal.showRelatedHint')}
          checked={appearance.product.showRelated}
          onChange={(event) => update({ ...appearance, product: { ...appearance.product, showRelated: event.target.checked } })}
        />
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
    </div>
  );
};
