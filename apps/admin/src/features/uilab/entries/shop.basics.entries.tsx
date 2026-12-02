import { useState } from 'react';
import { AvailabilityBadge } from '@salepilot/ui/commerce/atoms/AvailabilityBadge';
import { FilterChip } from '@salepilot/ui/commerce/atoms/FilterChip';
import { JsonLd } from '@salepilot/ui/commerce/atoms/JsonLd';
import { Price } from '@salepilot/ui/commerce/atoms/Price';
import { ProductImage } from '@salepilot/ui/commerce/atoms/ProductImage';
import { StoreLogo } from '@salepilot/ui/commerce/atoms/StoreLogo';
import { AddToCartButton } from '@salepilot/ui/commerce/molecules/AddToCartButton';
import { AssistantAvatar } from '@salepilot/ui/commerce/molecules/AssistantAvatar';
import { BookingQuoteSummary } from '@salepilot/ui/commerce/molecules/BookingQuoteSummary';
import { Breadcrumbs } from '@salepilot/ui/commerce/molecules/Breadcrumbs';
import { CartIndicator } from '@salepilot/ui/commerce/molecules/CartIndicator';
import { CategoryCard } from '@salepilot/ui/commerce/molecules/CategoryCard';
import { OptionCardGroup } from '@salepilot/ui/commerce/molecules/OptionCardGroup';
import { PolicyHighlight } from '@salepilot/ui/commerce/molecules/PolicyHighlight';
import { PriceBlock } from '@salepilot/ui/commerce/molecules/PriceBlock';
import { ProductSpecifications } from '@salepilot/ui/commerce/molecules/ProductSpecifications';
import { QuantityStepper } from '@salepilot/ui/commerce/molecules/QuantityStepper';
import { SearchEmptyState } from '@salepilot/ui/commerce/molecules/SearchEmptyState';
import { StoreAnnouncementBar } from '@salepilot/ui/commerce/molecules/StoreAnnouncementBar';
import { VariantSelector } from '@salepilot/ui/commerce/molecules/VariantSelector';
import { Icon } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { LabBlock } from '../components/LabBlock';
import type { LabEntryDef } from '../lib/labEntry';
import { SAMPLE_IMAGES, SAMPLE_TEXT } from '../uilab.samples.constants';
import {
  SHOP_ADD_STATUSES,
  SHOP_ASPECTS,
  SHOP_AVAILABILITY,
  SHOP_BOOKING_QUOTE,
  SHOP_BREADCRUMBS,
  SHOP_OPTION_CARDS,
  SHOP_PAYMENT_MODES,
  SHOP_POLICY_VARIANTS,
  SHOP_PREVIOUS_PRICE,
  SHOP_PRICE,
  SHOP_SPECIFICATIONS,
  SHOP_VARIANTS,
  SHOP_CATEGORY_VARIANTS,
  sampleAppearanceImage,
} from '../uilab.shop.constants';

const ROW = 'flex flex-wrap items-center gap-3';
const NOOP = () => undefined;
const JSON_LD_SAMPLE = { '@context': 'https://schema.org', '@type': 'Product', name: SAMPLE_TEXT.title } as const;

const AvailabilityBadgeSample = () => (
  <LabBlock id="shop-availability" title={t('uiLab.blocks.variants')}>
    <div className={ROW}>
      {SHOP_AVAILABILITY.map((status) => (
        <AvailabilityBadge key={status} status={status} {...(status === 'low_stock' ? { quantity: 3 } : {})} showDot />
      ))}
    </div>
  </LabBlock>
);

const FilterChipSample = () => (
  <LabBlock id="shop-filterchip" title={t('uiLab.blocks.examples')}>
    <div className={ROW}>
      <FilterChip label={SAMPLE_TEXT.optionOne} onRemove={NOOP} />
      <FilterChip label={SAMPLE_TEXT.long} onRemove={NOOP} />
    </div>
  </LabBlock>
);

const JsonLdSample = () => (
  <LabBlock id="shop-jsonld" title={t('uiLab.blocks.source')}>
    <JsonLd data={JSON_LD_SAMPLE} />
    <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-[var(--color-surface-subtle)] p-3 text-xs">{JSON.stringify(JSON_LD_SAMPLE, null, 2)}</pre>
  </LabBlock>
);

const PriceSample = () => (
  <LabBlock id="shop-price" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-col gap-3">
      <Price currentPrice={SHOP_PRICE} />
      <Price currentPrice={SHOP_PRICE} previousPrice={SHOP_PREVIOUS_PRICE} />
    </div>
  </LabBlock>
);

const ProductImageSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="shop-image-aspects" title={t('uiLab.blocks.variants')}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {SHOP_ASPECTS.map((aspect) => (
          <ProductImage key={aspect} src={SAMPLE_IMAGES.a} alt={aspect} aspectRatio={aspect} />
        ))}
      </div>
    </LabBlock>
    <LabBlock id="shop-image-decorative" title={t('uiLab.blocks.decorative')}>
      <div className="w-40">
        <ProductImage src={SAMPLE_IMAGES.b} alt="" decorative aspectRatio="square" />
      </div>
    </LabBlock>
  </div>
);

const StoreLogoSample = () => (
  <LabBlock id="shop-logo" title={t('uiLab.blocks.variants')}>
    <div className={ROW}>
      <StoreLogo businessName={SAMPLE_TEXT.business} fallbackLabel={SAMPLE_TEXT.business} image={sampleAppearanceImage(SAMPLE_IMAGES.a, SAMPLE_TEXT.business)} />
      <StoreLogo businessName={SAMPLE_TEXT.business} fallbackLabel={SAMPLE_TEXT.business} image={null} />
      <StoreLogo fallbackLabel={SAMPLE_TEXT.business} />
    </div>
  </LabBlock>
);

const AddToCartButtonSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="shop-add-states" title={t('uiLab.blocks.states')}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {SHOP_ADD_STATUSES.map((status) => (
          <AddToCartButton key={status} status={status} onClick={NOOP} {...(status === 'disabled' ? { reason: SAMPLE_TEXT.hint } : {})} />
        ))}
      </div>
    </LabBlock>
    <LabBlock id="shop-add-compact" title={t('uiLab.blocks.compact')}>
      <div className="w-40">
        <AddToCartButton status="idle" onClick={NOOP} compact hideIcon />
      </div>
    </LabBlock>
  </div>
);

const AssistantAvatarSample = () => (
  <LabBlock id="shop-assistant-avatar" title={t('uiLab.blocks.variants')}>
    <div className={ROW}>
      <AssistantAvatar />
      <AssistantAvatar size="sm" presence />
      <AssistantAvatar src={SAMPLE_IMAGES.b} alt={SAMPLE_TEXT.person} />
      <div className="rounded-xl bg-[var(--color-primary)] p-3">
        <AssistantAvatar on="primary" />
      </div>
    </div>
  </LabBlock>
);

const BookingQuoteSummarySample = () => (
  <LabBlock id="shop-quote" title={t('uiLab.blocks.variants')}>
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {SHOP_PAYMENT_MODES.map((mode) => (
        <BookingQuoteSummary key={mode} paymentMode={mode} {...SHOP_BOOKING_QUOTE} depositPercent={mode === 'deposit' ? SHOP_BOOKING_QUOTE.depositPercent : null} />
      ))}
    </div>
  </LabBlock>
);

const BreadcrumbsSample = () => (
  <LabBlock id="shop-breadcrumbs" title={t('uiLab.blocks.examples')}>
    <Breadcrumbs items={SHOP_BREADCRUMBS} />
  </LabBlock>
);

const CartIndicatorSample = () => (
  <LabBlock id="shop-cartindicator" title={t('uiLab.blocks.states')}>
    <div className={ROW}>
      <CartIndicator count={0} onClick={NOOP} />
      <CartIndicator count={3} onClick={NOOP} />
      <CartIndicator count={120} onClick={NOOP} />
    </div>
  </LabBlock>
);

const CategoryCardSample = () => (
  <LabBlock id="shop-categorycard" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-col gap-3">
      {SHOP_CATEGORY_VARIANTS.map((variant) => (
        <div key={variant} className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <CategoryCard name={SAMPLE_TEXT.optionOne} count={24} variant={variant} image={{ url: SAMPLE_IMAGES.a, altText: SAMPLE_TEXT.optionOne }} onClick={NOOP} />
          <CategoryCard name={SAMPLE_TEXT.optionTwo} count={1} variant={variant} image={null} onClick={NOOP} />
        </div>
      ))}
    </div>
  </LabBlock>
);

const OptionCardGroupSample = () => {
  const [selected, setSelected] = useState<string>(SHOP_OPTION_CARDS[0]?.value ?? '');
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="shop-options-normal" title={t('uiLab.blocks.interactive')}>
        <OptionCardGroup name="uilab-shipping" legend={SAMPLE_TEXT.label} options={SHOP_OPTION_CARDS} selectedValue={selected} onSelect={setSelected} emptyMessage={SAMPLE_TEXT.hint} loadingMessage={t('common.loading')} />
      </LabBlock>
      <LabBlock id="shop-options-loading" title={t('uiLab.blocks.loading')}>
        <OptionCardGroup name="uilab-loading" legend={SAMPLE_TEXT.label} options={[]} isLoading emptyMessage={SAMPLE_TEXT.hint} loadingMessage={t('common.loading')} />
      </LabBlock>
      <LabBlock id="shop-options-empty" title={t('uiLab.blocks.empty')}>
        <OptionCardGroup name="uilab-empty" legend={SAMPLE_TEXT.label} options={[]} emptyMessage={SAMPLE_TEXT.hint} loadingMessage={t('common.loading')} />
      </LabBlock>
      <LabBlock id="shop-options-error" title={t('uiLab.blocks.error')}>
        <OptionCardGroup name="uilab-error" legend={SAMPLE_TEXT.label} options={SHOP_OPTION_CARDS} onSelect={NOOP} error={SAMPLE_TEXT.error} emptyMessage={SAMPLE_TEXT.hint} loadingMessage={t('common.loading')} />
      </LabBlock>
    </div>
  );
};

const PolicyHighlightSample = () => (
  <LabBlock id="shop-policy" title={t('uiLab.blocks.variants')}>
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {SHOP_POLICY_VARIANTS.map((variant) => (
        <PolicyHighlight key={variant} variant={variant} icon={<Icon name="ShieldCheck" size="md" />} title={SAMPLE_TEXT.title} text={SAMPLE_TEXT.body} link={{ to: '#', label: SAMPLE_TEXT.open }} />
      ))}
    </div>
  </LabBlock>
);

const PriceBlockSample = () => (
  <LabBlock id="shop-priceblock" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-col gap-4">
      <PriceBlock price={SHOP_PRICE} showTaxes />
      <PriceBlock price={SHOP_PRICE} originalPrice={SHOP_PREVIOUS_PRICE} showTaxes />
    </div>
  </LabBlock>
);

const ProductSpecificationsSample = () => (
  <LabBlock id="shop-specs" title={t('uiLab.blocks.examples')}>
    <ProductSpecifications title={SAMPLE_TEXT.title} rows={SHOP_SPECIFICATIONS} />
  </LabBlock>
);

const QuantityStepperSample = () => {
  const [quantity, setQuantity] = useState(2);
  return (
    <LabBlock id="shop-stepper" title={t('uiLab.blocks.states')}>
      <div className={ROW}>
        <QuantityStepper quantity={quantity} min={1} max={5} onChange={setQuantity} />
        <QuantityStepper quantity={1} min={1} max={1} onChange={NOOP} />
        <QuantityStepper quantity={2} onChange={NOOP} disabled />
      </div>
    </LabBlock>
  );
};

const SearchEmptyStateSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="shop-search-empty" title={t('uiLab.blocks.empty')}>
      <SearchEmptyState query={SAMPLE_TEXT.optionOne} onClearFilters={NOOP} onGoHome={NOOP} />
    </LabBlock>
    <LabBlock id="shop-search-suggest" title={t('uiLab.blocks.withSuggestion')}>
      <SearchEmptyState query={SAMPLE_TEXT.optionOne} didYouMean={SAMPLE_TEXT.optionTwo} onClearFilters={NOOP} onGoHome={NOOP} />
    </LabBlock>
  </div>
);

const StoreAnnouncementBarSample = () => (
  <LabBlock id="shop-announcement" title={t('uiLab.blocks.states')}>
    <StoreAnnouncementBar text={SAMPLE_TEXT.body} label={SAMPLE_TEXT.label} />
    <StoreAnnouncementBar text={SAMPLE_TEXT.long} label={SAMPLE_TEXT.label} />
    <StoreAnnouncementBar text={null} label={SAMPLE_TEXT.label} />
  </LabBlock>
);

const VariantSelectorSample = () => {
  const [selected, setSelected] = useState<string | undefined>(SHOP_VARIANTS[0]?.id);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="shop-variants-normal" title={t('uiLab.blocks.interactive')}>
        <VariantSelector variants={SHOP_VARIANTS} onSelect={setSelected} {...(selected ? { selectedVariantId: selected } : {})} />
      </LabBlock>
      <LabBlock id="shop-variants-error" title={t('uiLab.blocks.error')}>
        <VariantSelector variants={SHOP_VARIANTS} onSelect={NOOP} hasError errorMessage={SAMPLE_TEXT.error} />
      </LabBlock>
    </div>
  );
};

export const SHOP_ATOM_ENTRIES: readonly LabEntryDef[] = [
  { id: 'shop-availabilityBadge', name: 'AvailabilityBadge', layer: 'shop', tier: 'atoms', icon: 'Package', Sample: AvailabilityBadgeSample },
  { id: 'shop-filterChip', name: 'FilterChip', layer: 'shop', tier: 'atoms', icon: 'Tag', Sample: FilterChipSample },
  { id: 'shop-jsonLd', name: 'JsonLd', layer: 'shop', tier: 'atoms', icon: 'ScrollText', Sample: JsonLdSample },
  { id: 'shop-price', name: 'Price', layer: 'shop', tier: 'atoms', icon: 'Wallet', Sample: PriceSample },
  { id: 'shop-productImage', name: 'ProductImage', layer: 'shop', tier: 'atoms', icon: 'Package', Sample: ProductImageSample },
  { id: 'shop-storeLogo', name: 'StoreLogo', layer: 'shop', tier: 'atoms', icon: 'Store', Sample: StoreLogoSample },
];

export const SHOP_MOLECULE_ENTRIES: readonly LabEntryDef[] = [
  { id: 'shop-addToCartButton', name: 'AddToCartButton', layer: 'shop', tier: 'molecules', icon: 'ShoppingCart', Sample: AddToCartButtonSample },
  { id: 'shop-assistantAvatar', name: 'AssistantAvatar', layer: 'shop', tier: 'molecules', icon: 'MessageSquare', Sample: AssistantAvatarSample },
  { id: 'shop-bookingQuoteSummary', name: 'BookingQuoteSummary', layer: 'shop', tier: 'molecules', icon: 'Wallet', Sample: BookingQuoteSummarySample },
  { id: 'shop-breadcrumbs', name: 'Breadcrumbs', layer: 'shop', tier: 'molecules', icon: 'ChevronRight', Sample: BreadcrumbsSample },
  { id: 'shop-cartIndicator', name: 'CartIndicator', layer: 'shop', tier: 'molecules', icon: 'ShoppingCart', Sample: CartIndicatorSample },
  { id: 'shop-categoryCard', name: 'CategoryCard', layer: 'shop', tier: 'molecules', icon: 'Layers', Sample: CategoryCardSample },
  { id: 'shop-optionCardGroup', name: 'OptionCardGroup', layer: 'shop', tier: 'molecules', icon: 'Check', Sample: OptionCardGroupSample },
  { id: 'shop-policyHighlight', name: 'PolicyHighlight', layer: 'shop', tier: 'molecules', icon: 'ShieldCheck', Sample: PolicyHighlightSample },
  { id: 'shop-priceBlock', name: 'PriceBlock', layer: 'shop', tier: 'molecules', icon: 'Wallet', Sample: PriceBlockSample },
  { id: 'shop-productSpecifications', name: 'ProductSpecifications', layer: 'shop', tier: 'molecules', icon: 'Table2', Sample: ProductSpecificationsSample },
  { id: 'shop-quantityStepper', name: 'QuantityStepper', layer: 'shop', tier: 'molecules', icon: 'Plus', Sample: QuantityStepperSample },
  { id: 'shop-searchEmptyState', name: 'SearchEmptyState', layer: 'shop', tier: 'molecules', icon: 'Search', Sample: SearchEmptyStateSample },
  { id: 'shop-storeAnnouncementBar', name: 'StoreAnnouncementBar', layer: 'shop', tier: 'molecules', icon: 'Megaphone', Sample: StoreAnnouncementBarSample },
  { id: 'shop-variantSelector', name: 'VariantSelector', layer: 'shop', tier: 'molecules', icon: 'Shapes', Sample: VariantSelectorSample },
];
