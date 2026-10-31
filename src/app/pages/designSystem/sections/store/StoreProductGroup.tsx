import React, { useState } from 'react';
import { useToast } from '@/shared/ui';
import { AvailabilityBadge, Price, ProductImage } from '@/shared/ui/commerce/atoms';
import { JsonLd } from '@/shared/ui/commerce/atoms/JsonLd';
import { AddToCartButton, PriceBlock, ProductSpecifications, QuantityStepper } from '@/shared/ui/commerce/molecules';
import { VariantSelector } from '@/shared/ui/commerce/molecules/VariantSelector';
import { ProductGallery } from '@/shared/ui/commerce/organisms/ProductGallery';
import { mapToMoney } from '@/shared/commerce/mappers';
import type { Variant } from '@/shared/commerce/types';
import { useTranslation } from '@/shared/i18n';
import { DS_COMPONENT_TITLES, DS_LAYERS, DS_SAMPLE, DS_SPEC_ROWS } from '../../../designSystemShowcase.constants';
import { DS_SAMPLE_GALLERY } from '../../organismSamples.constants';
import { DesignSystemBookingSamples } from '../../DesignSystemBookingSamples';
import { DsBlock, DsGroup, DsSample } from '../../DsBlock';

const SAMPLE_VARIANTS: Variant[] = [
  { id: 'ds-var-s', sku: 'DS-S', name: 'S', attributes: { talla: 'S' }, price: mapToMoney(45000), stock: 8, isAvailable: true },
  { id: 'ds-var-m', sku: 'DS-M', name: 'M', attributes: { talla: 'M' }, price: mapToMoney(45000), stock: 3, isAvailable: true },
  { id: 'ds-var-l', sku: 'DS-L', name: 'L', attributes: { talla: 'L' }, price: mapToMoney(45000), stock: 0, isAvailable: false },
];

const SAMPLE_JSON_LD = { '@context': 'https://schema.org', '@type': 'Product', name: 'Camiseta estampada' };

/** Ficha de producto y reserva de servicios. */
export const StoreProductGroup: React.FC = () => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const [quantity, setQuantity] = useState(1);
  const [variantId, setVariantId] = useState<string>('');

  return (
    <DsGroup id="store-product" title={t('designSystem.store.product.title')} description={t('designSystem.store.product.description')}>
      <DsBlock title={t('designSystem.organismSamples.galleryTitle')} description={t('designSystem.store.product.galleryDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.organism]}>
        <div className="max-w-md">
          <ProductGallery images={DS_SAMPLE_GALLERY} />
        </div>
        <DsSample title={DS_COMPONENT_TITLES.productImage}>
          <div className="grid max-w-xs grid-cols-2 gap-3">
            <ProductImage src="/assets/brand/salepilot-mark-light.png" alt={DS_SAMPLE.productAlt} className="rounded-xl" />
            <ProductImage src="" alt={DS_SAMPLE.missingImageAlt} className="rounded-xl" />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.store.product.price')} description={t('designSystem.store.product.priceDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <DsSample title={DS_COMPONENT_TITLES.price}>
          <Price currentPrice={mapToMoney(8990000)} previousPrice={mapToMoney(11990000)} />
        </DsSample>
        <DsSample title={DS_COMPONENT_TITLES.priceBlock}>
          <PriceBlock price={mapToMoney(8990000)} originalPrice={mapToMoney(11990000)} />
        </DsSample>
        <DsSample title={DS_COMPONENT_TITLES.availability}>
          <div className="flex flex-wrap gap-2">
            <AvailabilityBadge status="in_stock" />
            <AvailabilityBadge status="low_stock" quantity={3} />
            <AvailabilityBadge status="out_of_stock" />
            <AvailabilityBadge status="on_order" />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.store.product.choose')} description={t('designSystem.store.product.chooseDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.samples.commerce.variantSelector')}>
          <div className="max-w-md">
            <VariantSelector variants={SAMPLE_VARIANTS} onSelect={setVariantId} selectedVariantId={variantId} />
          </div>
        </DsSample>
        <DsSample title={DS_COMPONENT_TITLES.quantity}>
          <div className="max-w-sm space-y-3">
            <QuantityStepper quantity={quantity} min={1} max={10} onChange={setQuantity} />
            <AddToCartButton status="idle" onClick={() => showSuccess(t('designSystem.commerce.productAdded'))} />
            <div className="flex flex-wrap items-center gap-2">
              <AddToCartButton status="loading" onClick={() => undefined} hideIcon />
              <AddToCartButton status="success" onClick={() => undefined} hideIcon />
              <AddToCartButton status="error" onClick={() => undefined} hideIcon />
            </div>
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.store.product.details')} description={t('designSystem.store.product.detailsDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <DsSample title={DS_COMPONENT_TITLES.specifications}>
          <ProductSpecifications title={t('designSystem.commerce.specsTitle')} rows={DS_SPEC_ROWS} />
        </DsSample>
        <DsSample title={t('designSystem.samples.commerce.jsonLd')} description={t('designSystem.samples.commerce.jsonLdDescription')}>
          <JsonLd data={SAMPLE_JSON_LD} />
        </DsSample>
      </DsBlock>

      <DesignSystemBookingSamples />
    </DsGroup>
  );
};
