import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui';
import { JsonLd } from '@/shared/ui/commerce/atoms/JsonLd';
import { SearchBox } from '@/shared/ui/commerce/molecules/SearchBox';
import { VariantSelector } from '@/shared/ui/commerce/molecules/VariantSelector';
import { ContactBlock } from '@/shared/ui/commerce/organisms/ContactBlock';
import { HowItWorks } from '@/shared/ui/commerce/organisms/HowItWorks';
import { ProductCard } from '@/shared/ui/commerce/organisms/ProductCard';
import { StoryBlock } from '@/shared/ui/commerce/organisms/StoryBlock';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { mapToMoney } from '@/shared/commerce/mappers';
import type { Variant } from '@/shared/commerce/types';
import { useTranslation } from '@/shared/i18n';
import { DS_SAMPLE_HOME_CONTACT } from './homeTemplateSamples.constants';
import { DS_SAMPLE_PRODUCTS } from './storeSamples.constants';

const SAMPLE_VARIANTS: Variant[] = [
  { id: 'ds-var-s', sku: 'DS-S', name: 'S', attributes: { talla: 'S' }, price: mapToMoney(45000), stock: 8, isAvailable: true },
  { id: 'ds-var-m', sku: 'DS-M', name: 'M', attributes: { talla: 'M' }, price: mapToMoney(45000), stock: 3, isAvailable: true },
  { id: 'ds-var-l', sku: 'DS-L', name: 'L', attributes: { talla: 'L' }, price: mapToMoney(45000), stock: 0, isAvailable: false },
];

const SAMPLE_JSON_LD = { '@context': 'https://schema.org', '@type': 'Product', name: 'Camiseta estampada' };

/** Muestras en vivo de piezas de la tienda: los componentes reales con datos de ejemplo del catálogo. */
export const DesignSystemCommerceSamples: React.FC = () => {
  const { t } = useTranslation();
  const [variantId, setVariantId] = useState<string>('');
  const [lastSearch, setLastSearch] = useState('');
  const steps = [
    { title: t('designSystem.samples.commerce.step1Title'), description: t('designSystem.samples.commerce.step1Description') },
    { title: t('designSystem.samples.commerce.step2Title'), description: t('designSystem.samples.commerce.step2Description') },
    { title: t('designSystem.samples.commerce.step3Title'), description: t('designSystem.samples.commerce.step3Description') },
  ];
  const product = DS_SAMPLE_PRODUCTS[0];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('designSystem.samples.commerce.title')}</CardTitle>
        <CardDescription>{t('designSystem.samples.commerce.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.searchBox')}</h4>
          <div className="max-w-md">
            <SearchBox onSearch={setLastSearch} placeholder={t('designSystem.samples.commerce.searchPlaceholder')} />
          </div>
          {lastSearch && <p className="text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.searchResult', { query: lastSearch })}</p>}
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.variantSelector')}</h4>
          <div className="max-w-md">
            <VariantSelector variants={SAMPLE_VARIANTS} onSelect={setVariantId} selectedVariantId={variantId} />
          </div>
        </div>

        {product && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.productCard')}</h4>
            <div className="max-w-xs">
              <ProductCard product={product} />
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.storyBlock')}</h4>
          <StoryBlock title={t('designSystem.samples.commerce.storyTitle')} body={t('designSystem.samples.commerce.storyBody')} />
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.howItWorks')}</h4>
          <HowItWorks title={t('designSystem.samples.commerce.howTitle')} steps={steps} />
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.contactBlock')}</h4>
          <ContactBlock {...DS_SAMPLE_HOME_CONTACT} />
        </div>

        <div className="space-y-2">
          <div>
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.checkoutLayout')}</h4>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.checkoutLayoutDescription')}</p>
          </div>
          <div className="rounded-2xl border border-dashed border-[var(--color-border)]">
            <CheckoutLayout>
              <p className="text-sm text-[var(--color-text)]">{t('designSystem.samples.commerce.checkoutContent')}</p>
            </CheckoutLayout>
          </div>
        </div>

        <div className="space-y-2">
          <div>
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.jsonLd')}</h4>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.jsonLdDescription')}</p>
          </div>
          <JsonLd data={SAMPLE_JSON_LD} />
        </div>
      </CardContent>
    </Card>
  );
};
