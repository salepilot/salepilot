import React, { useRef } from 'react';
import { useWatch } from 'react-hook-form';
import { Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { mapToMoney } from '@/shared/commerce/mappers';
import type { ProductSummary } from '@/shared/commerce/types';
import { useStoreAppearance } from '@/shared/storefront-theme';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';

const SAMPLE_COUNT = 4;
const SAMPLE_BASE_PRICE_COP = 45000;
const SAMPLE_PRICE_STEP_COP = 12000;
const SAMPLE_CATEGORY_COUNT = 3;
/** Alto máximo del recuadro: la vista previa se desplaza dentro y los controles siguen a la vista. */
const PREVIEW_SCROLL = 'max-h-96 overflow-y-auto lg:max-h-[32rem]';

const sampleProduct = (number: number, name: string): ProductSummary => {
  const priceCop = SAMPLE_BASE_PRICE_COP + number * SAMPLE_PRICE_STEP_COP;
  return { id: `preview-${number}`, name, slug: `preview-${number}`, priceCop, price: mapToMoney(priceCop), previousPriceCop: null, isAvailable: true, imageUrl: '' };
};

/**
 * Vista previa en vivo del inicio con los componentes reales de la tienda, datos de ejemplo y el tema claro
 * (la tienda no tiene modo oscuro). No es interactiva: ni se enfoca ni navega.
 */
export const AppearancePreview: React.FC<{ form: SettingsForm }> = ({ form }) => {
  const { t } = useTranslation();
  const { appearance } = useAppearanceValue(form);
  const [companyName, phone, email, address, shipping] = useWatch({
    control: form.control,
    name: ['companyName', 'phone', 'supportEmail', 'address', 'shipping'],
  });
  const frameRef = useRef<HTMLDivElement>(null);
  useStoreAppearance(frameRef, appearance);

  const products = Array.from({ length: SAMPLE_COUNT }, (_, index) =>
    sampleProduct(index + 1, t('storeSettings.appearance.sampleProduct', { number: index + 1 })),
  );
  const categories = Array.from({ length: SAMPLE_CATEGORY_COUNT }, (_, index) => ({
    id: `preview-cat-${index + 1}`,
    name: t('storeSettings.appearance.sampleCategory', { number: index + 1 }),
    slug: `preview-cat-${index + 1}`,
    count: SAMPLE_COUNT,
  }));

  return (
    <section aria-labelledby="appearance-preview" className="space-y-2">
      <div>
        <h3 id="appearance-preview" className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.appearance.previewTitle')}
        </h3>
        <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearance.previewHint')}</p>
      </div>
      <div
        ref={frameRef}
        inert
        aria-hidden="true"
        className={`force-light-theme ${PREVIEW_SCROLL} rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[var(--color-text)] md:p-6`}
      >
        <StoreHomeLayout
          appearance={appearance}
          businessName={companyName}
          categories={categories}
          contact={{ phone, email, address }}
          renderFeatured={(gridClassName) => <ProductGrid products={products} gridClassName={gridClassName} />}
          policies={
            shipping.trim() === '' ? null : (
              <PolicyHighlight icon={<Icon name="Package" size={24} />} title={t('storefront.home.shippingTitle')} text={shipping} />
            )
          }
          onExplore={() => undefined}
          onCategory={() => undefined}
        />
      </div>
    </section>
  );
};
