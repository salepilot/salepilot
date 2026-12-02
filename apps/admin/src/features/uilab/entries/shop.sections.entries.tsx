import { useState } from 'react';
import { Icon } from '@salepilot/ui';
import { Button } from '@salepilot/ui/atoms/Button';
import { Switch } from '@salepilot/ui/atoms/Switch';
import { Price } from '@salepilot/ui/commerce/atoms/Price';
import { ProductImage } from '@salepilot/ui/commerce/atoms/ProductImage';
import { PolicyHighlight } from '@salepilot/ui/commerce/molecules/PolicyHighlight';
import { AssistantLauncher } from '@salepilot/ui/commerce/organisms/AssistantLauncher';
import { AssistantPanel } from '@salepilot/ui/commerce/organisms/AssistantPanel';
import { BannersBlock } from '@salepilot/ui/commerce/organisms/BannersBlock';
import { BookingSlotPicker } from '@salepilot/ui/commerce/organisms/BookingSlotPicker';
import { CartLines, type CartLineItem } from '@salepilot/ui/commerce/organisms/CartLines';
import { CartSummary } from '@salepilot/ui/commerce/organisms/CartSummary';
import { CategoryMenu } from '@salepilot/ui/commerce/organisms/CategoryMenu';
import { CheckoutSummary } from '@salepilot/ui/commerce/organisms/CheckoutSummary';
import { ContactBlock } from '@salepilot/ui/commerce/organisms/ContactBlock';
import { FaqBlock } from '@salepilot/ui/commerce/organisms/FaqBlock';
import { FiltersPanel } from '@salepilot/ui/commerce/organisms/FiltersPanel';
import { HeroBanner } from '@salepilot/ui/commerce/organisms/HeroBanner';
import { HowItWorks } from '@salepilot/ui/commerce/organisms/HowItWorks';
import { MiniCartDrawer } from '@salepilot/ui/commerce/organisms/MiniCartDrawer';
import { OrderSummary } from '@salepilot/ui/commerce/organisms/OrderSummary';
import { PartnersBlock } from '@salepilot/ui/commerce/organisms/PartnersBlock';
import { ProductGallery } from '@salepilot/ui/commerce/organisms/ProductGallery';
import { PromoBanner } from '@salepilot/ui/commerce/organisms/PromoBanner';
import { ResultStates } from '@salepilot/ui/commerce/organisms/ResultStates';
import { SortSelect } from '@salepilot/ui/commerce/organisms/SortSelect';
import { StoreUnavailableState } from '@salepilot/ui/commerce/organisms/StoreUnavailableState';
import { StoryBlock } from '@salepilot/ui/commerce/organisms/StoryBlock';
import { TestimonialsBlock } from '@salepilot/ui/commerce/organisms/TestimonialsBlock';
import { CheckoutLayout } from '@salepilot/ui/commerce/templates/CheckoutLayout';
import { StoreHomeLayout } from '@salepilot/ui/commerce/templates/StoreHomeLayout';
import { ChatBubble } from '@salepilot/ui/molecules/ChatBubble';
import { ChatSurface } from '@salepilot/ui/molecules/ChatSurface';
import { Chip } from '@salepilot/ui/molecules/Chip';
import { LAB_SERVER_ERROR } from '../uilab.constants';
import { t } from '@/shared/i18n';
import { LabBlock } from '../components/LabBlock';
import type { LabEntryDef } from '../lib/labEntry';
import { SAMPLE_IMAGES, SAMPLE_TEXT } from '../uilab.samples.constants';
import {
  SHOP_ACTIVE_FILTERS,
  SHOP_BANNERS,
  SHOP_CART,
  SHOP_CART_LINES,
  SHOP_CATEGORIES,
  SHOP_CATEGORY_ORIENTATIONS,
  SHOP_CHECKOUT_PREFIX,
  SHOP_CONTACT,
  SHOP_FACETS,
  SHOP_FAQ,
  SHOP_GALLERY,
  SHOP_HERO_IMAGE,
  SHOP_HERO_VARIANTS,
  SHOP_HOME_CATEGORIES,
  SHOP_ORDER_ADDRESS,
  SHOP_ORDER_ITEMS,
  SHOP_PARTNERS,
  SHOP_PRICE,
  SHOP_RESULT_TYPES,
  SHOP_SELLER,
  SHOP_SLOTS,
  SHOP_SORT_VALUES,
  SHOP_STEPS,
  SHOP_STORY_IMAGE,
  SHOP_TEMPLATE_IDS,
  SHOP_TESTIMONIALS,
  SHOP_TOTAL,
  SHOP_WEEK_START,
  shopAppearance,
} from '../uilab.shop.constants';

const ROW = 'flex flex-wrap items-center gap-3';
const NOOP = () => undefined;

const AssistantLauncherSample = () => {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <LabBlock id="shop-launcher" title={t('uiLab.blocks.interactive')}>
      <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.blocks.fixedHint')}</p>
      <Switch label={t('uiLab.blocks.showOnScreen')} checked={visible} onChange={(event) => setVisible(event.target.checked)} />
      {visible ? <AssistantLauncher isOpen={open} onClick={() => setOpen(!open)} avatarUrl={SAMPLE_IMAGES.b} /> : null}
    </LabBlock>
  );
};

const AssistantPanelSample = () => {
  const [open, setOpen] = useState(false);
  return (
    <LabBlock id="shop-assistant-panel" title={t('uiLab.blocks.interactive')}>
      <Button onClick={() => setOpen(true)}>
        <Icon name="MessageSquare" size="sm" />
        {t('uiLab.blocks.openSample')}
      </Button>
      <AssistantPanel isOpen={open} onClose={() => setOpen(false)} title={SAMPLE_TEXT.business} subtitle={SAMPLE_TEXT.subtitle} avatarUrl={SAMPLE_IMAGES.b}>
        <ChatSurface className="flex h-full flex-col gap-2 p-3">
          <ChatBubble side="incoming" time={SAMPLE_TEXT.time} label={SAMPLE_TEXT.person}>
            {SAMPLE_TEXT.chatIncoming}
          </ChatBubble>
          <ChatBubble side="outgoing" tone="brand" time={SAMPLE_TEXT.time} label={SAMPLE_TEXT.business}>
            {SAMPLE_TEXT.chatOutgoing}
          </ChatBubble>
        </ChatSurface>
      </AssistantPanel>
    </LabBlock>
  );
};

const BannersBlockSample = () => (
  <LabBlock id="shop-banners" title={t('uiLab.blocks.variants')}>
    <BannersBlock items={SHOP_BANNERS} />
  </LabBlock>
);

const BookingSlotPickerSample = () => {
  const [value, setValue] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState<string>(SHOP_WEEK_START);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="shop-slots-normal" title={t('uiLab.blocks.interactive')}>
        <BookingSlotPicker slots={SHOP_SLOTS} value={value} onChange={setValue} weekStart={weekStart} onWeekChange={setWeekStart} canGoBack />
      </LabBlock>
      <LabBlock id="shop-slots-loading" title={t('uiLab.blocks.loading')}>
        <BookingSlotPicker slots={[]} value={null} onChange={NOOP} weekStart={SHOP_WEEK_START} onWeekChange={NOOP} canGoBack={false} isLoading />
      </LabBlock>
      <LabBlock id="shop-slots-empty" title={t('uiLab.blocks.empty')}>
        <BookingSlotPicker slots={[]} value={null} onChange={NOOP} weekStart={SHOP_WEEK_START} onWeekChange={NOOP} canGoBack={false} />
      </LabBlock>
    </div>
  );
};

const CartLinesSample = () => {
  const [lines, setLines] = useState<CartLineItem[]>(SHOP_CART_LINES);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="shop-lines-normal" title={t('uiLab.blocks.interactive')}>
        <CartLines
          lines={lines}
          onQuantityChange={(lineId, quantity) => setLines(lines.map((line) => (line.id === lineId ? { ...line, quantity } : line)))}
          onRemove={(lineId) => setLines(lines.filter((line) => line.id !== lineId))}
        />
        {lines.length < SHOP_CART_LINES.length ? (
          <Button variant="outline" size="sm" onClick={() => setLines(SHOP_CART_LINES)}>
            <Icon name="RefreshCw" size="sm" />
            {t('uiLab.reset')}
          </Button>
        ) : null}
      </LabBlock>
      <LabBlock id="shop-lines-busy" title={t('uiLab.blocks.loading')}>
        <CartLines lines={SHOP_CART_LINES.slice(0, 1)} onQuantityChange={NOOP} onRemove={NOOP} isBusy />
      </LabBlock>
    </div>
  );
};

const CartSummarySample = () => (
  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
    <LabBlock id="shop-cartsummary-normal" title={t('uiLab.blocks.normal')}>
      <CartSummary subtotal={SHOP_PRICE} total={SHOP_TOTAL} taxIncluded shippingText={SAMPLE_TEXT.hint} onCheckout={NOOP} />
    </LabBlock>
    <LabBlock id="shop-cartsummary-busy" title={t('uiLab.blocks.loading')}>
      <CartSummary subtotal={SHOP_PRICE} total={SHOP_TOTAL} onCheckout={NOOP} isProcessing />
    </LabBlock>
    <LabBlock id="shop-cartsummary-blocked" title={t('uiLab.blocks.unavailable')}>
      <CartSummary subtotal={SHOP_PRICE} total={SHOP_TOTAL} onCheckout={NOOP} checkoutBlockedReason={SAMPLE_TEXT.error} />
    </LabBlock>
  </div>
);

const CategoryMenuSample = () => {
  const [active, setActive] = useState<string>(SHOP_CATEGORIES[0].slug);
  return (
    <LabBlock id="shop-categorymenu" title={t('uiLab.blocks.variants')}>
      {SHOP_CATEGORY_ORIENTATIONS.map((orientation) => (
        <CategoryMenu key={orientation} categories={[...SHOP_CATEGORIES]} activeCategory={active} onSelect={setActive} orientation={orientation} />
      ))}
    </LabBlock>
  );
};

const CheckoutSummarySample = () => (
  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
    <LabBlock id="shop-checkoutsummary-normal" title={t('uiLab.blocks.normal')}>
      <CheckoutSummary cart={SHOP_CART} shippingCostCop={12000} totalCop={651700} deliveryEta={SAMPLE_TEXT.hint} withdrawalHref="#" idPrefix={SHOP_CHECKOUT_PREFIX.full} />
    </LabBlock>
    <LabBlock id="shop-checkoutsummary-pending" title={t('uiLab.blocks.loading')}>
      <CheckoutSummary cart={SHOP_CART} shippingCostCop={null} totalCop={null} idPrefix={SHOP_CHECKOUT_PREFIX.flat} flat />
    </LabBlock>
  </div>
);

const ContactBlockSample = () => (
  <LabBlock id="shop-contact" title={t('uiLab.blocks.examples')}>
    <ContactBlock id="uilab-contact" {...SHOP_CONTACT} />
  </LabBlock>
);

const FaqBlockSample = () => (
  <LabBlock id="shop-faq" title={t('uiLab.blocks.examples')}>
    <FaqBlock title={SAMPLE_TEXT.title} items={SHOP_FAQ} />
  </LabBlock>
);

const FiltersPanelSample = () => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Record<string, string[]>>(SHOP_ACTIVE_FILTERS);
  const toggle = (key: string, value: string) => {
    const current = active[key] ?? [];
    setActive({ ...active, [key]: current.includes(value) ? current.filter((item) => item !== value) : [...current, value] });
  };
  return (
    <LabBlock id="shop-filters" title={t('uiLab.blocks.interactive')}>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Icon name="SlidersHorizontal" size="sm" />
        {t('uiLab.blocks.openSample')}
      </Button>
      <FiltersPanel facets={SHOP_FACETS} activeFilters={active} onFilterChange={toggle} onClearFilters={() => setActive({})} isOpen={open} onClose={() => setOpen(false)} resultsCount={18} />
    </LabBlock>
  );
};

const HeroBannerSample = () => (
  <div className="flex flex-col gap-6">
    {SHOP_HERO_VARIANTS.map((variant) => (
      <LabBlock key={variant} id={`shop-hero-${variant}`} title={variant}>
        <HeroBanner
          variant={variant}
          headingLevel="h2"
          title={SAMPLE_TEXT.title}
          description={SAMPLE_TEXT.body}
          ctaLabel={SAMPLE_TEXT.action}
          onCta={NOOP}
          secondaryCtaLabel={SAMPLE_TEXT.open}
          onSecondaryCta={NOOP}
          image={variant === 'image' || variant === 'split' ? SHOP_HERO_IMAGE : null}
        />
      </LabBlock>
    ))}
  </div>
);

const HowItWorksSample = () => (
  <LabBlock id="shop-how" title={t('uiLab.blocks.examples')}>
    <HowItWorks title={SAMPLE_TEXT.title} steps={SHOP_STEPS} />
  </LabBlock>
);

const MiniCartDrawerSample = () => {
  const [open, setOpen] = useState(false);
  return (
    <LabBlock id="shop-minicart" title={t('uiLab.blocks.interactive')}>
      <Button onClick={() => setOpen(true)}>
        <Icon name="ShoppingCart" size="sm" />
        {t('uiLab.blocks.openSample')}
      </Button>
      <MiniCartDrawer
        isOpen={open}
        onClose={() => setOpen(false)}
        addedItem={{ name: SAMPLE_TEXT.title, imageUrl: SAMPLE_IMAGES.a, variantName: SAMPLE_TEXT.optionOne, quantity: 1, price: SHOP_PRICE }}
        cartTotal={SHOP_TOTAL}
        totalItemsCount={3}
        onViewCart={() => setOpen(false)}
      />
    </LabBlock>
  );
};

const OrderSummarySample = () => (
  <LabBlock id="shop-order" title={t('uiLab.blocks.examples')}>
    <OrderSummary items={SHOP_ORDER_ITEMS} taxAmountCop={102128} shippingCostCop={12000} totalCop={651700} paymentStatusLabel={SAMPLE_TEXT.label} shippingAddress={SHOP_ORDER_ADDRESS} />
  </LabBlock>
);

const PartnersBlockSample = () => (
  <LabBlock id="shop-partners" title={t('uiLab.blocks.examples')}>
    <PartnersBlock title={SAMPLE_TEXT.title} items={SHOP_PARTNERS} />
  </LabBlock>
);

const ProductGallerySample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="shop-gallery-many" title={t('uiLab.blocks.interactive')}>
      <ProductGallery images={SHOP_GALLERY} />
    </LabBlock>
    <LabBlock id="shop-gallery-single" title={t('uiLab.blocks.compact')}>
      <ProductGallery images={SHOP_GALLERY.slice(0, 1)} />
    </LabBlock>
  </div>
);

const PromoBannerSample = () => (
  <LabBlock id="shop-promo" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-col gap-4">
      {SHOP_BANNERS.map((banner, index) => (
        <PromoBanner key={index} banner={banner} compact={index === 1} />
      ))}
    </div>
  </LabBlock>
);

const ResultStatesSample = () => (
  <LabBlock id="shop-results" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-col gap-4">
      {SHOP_RESULT_TYPES.map((type) => (
        <ResultStates key={type} type={type} title={SAMPLE_TEXT.title} description={SAMPLE_TEXT.body} actionLabel={SAMPLE_TEXT.action} onRetry={NOOP} {...(type === 'error' ? { error: LAB_SERVER_ERROR } : {})} />
      ))}
    </div>
  </LabBlock>
);

const SortSelectSample = () => {
  const [value, setValue] = useState<string>(SHOP_SORT_VALUES[0]);
  return (
    <LabBlock id="shop-sort" title={t('uiLab.blocks.interactive')}>
      <SortSelect value={value} onChange={setValue} />
    </LabBlock>
  );
};

const StoreUnavailableStateSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="shop-unavailable-draft" title={t('uiLab.blocks.unavailable')}>
      <StoreUnavailableState variant="inline" headingLevel="h2" />
    </LabBlock>
    <LabBlock id="shop-unavailable-suspended" title={t('uiLab.blocks.suspended')}>
      <StoreUnavailableState variant="inline" headingLevel="h2" seller={SHOP_SELLER} />
    </LabBlock>
  </div>
);

const StoryBlockSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="shop-story-image" title={t('uiLab.blocks.withIcon')}>
      <StoryBlock title={SAMPLE_TEXT.title} body={SAMPLE_TEXT.body} image={SHOP_STORY_IMAGE} hasAccent />
    </LabBlock>
    <LabBlock id="shop-story-plain" title={t('uiLab.blocks.compact')}>
      <StoryBlock title={SAMPLE_TEXT.title} body={SAMPLE_TEXT.long} />
    </LabBlock>
  </div>
);

const TestimonialsBlockSample = () => (
  <LabBlock id="shop-testimonials" title={t('uiLab.blocks.examples')}>
    <TestimonialsBlock title={SAMPLE_TEXT.title} items={SHOP_TESTIMONIALS} />
  </LabBlock>
);

const CheckoutLayoutSample = () => (
  <LabBlock id="shop-checkoutlayout" title={t('uiLab.blocks.composition')}>
    <div className="overflow-hidden rounded-xl border border-dashed border-[var(--color-border)]">
      <CheckoutLayout>
        <h3 className="mb-3 text-lg font-semibold">{SAMPLE_TEXT.title}</h3>
        <p className="text-sm">{SAMPLE_TEXT.body}</p>
      </CheckoutLayout>
    </div>
  </LabBlock>
);

const StoreHomeLayoutSample = () => {
  const [templateId, setTemplateId] = useState<(typeof SHOP_TEMPLATE_IDS)[number]>('essential');
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="shop-home-template" title={t('uiLab.blocks.variants')}>
        <div className={ROW}>
          {SHOP_TEMPLATE_IDS.map((id) => (
            <Chip key={id} pressed={templateId === id} onClick={() => setTemplateId(id)}>
              {id}
            </Chip>
          ))}
        </div>
      </LabBlock>
      <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <StoreHomeLayout
          appearance={shopAppearance(templateId)}
          businessName={SAMPLE_TEXT.business}
          categories={SHOP_HOME_CATEGORIES}
          contact={SHOP_CONTACT}
          headingLevel="h2"
          onExplore={NOOP}
          onCategory={NOOP}
          renderFeatured={(gridClassName) => (
            <div className={gridClassName}>
              {SHOP_GALLERY.map((image) => (
                <div key={image.alt} className="flex flex-col gap-2">
                  <ProductImage src={image.url} alt={image.alt} aspectRatio="square" />
                  <Price currentPrice={SHOP_PRICE} />
                </div>
              ))}
            </div>
          )}
          policies={<PolicyHighlight variant="inline" icon={<Icon name="ShieldCheck" size="md" />} title={SAMPLE_TEXT.title} text={SAMPLE_TEXT.body} />}
        />
      </div>
    </div>
  );
};

export const SHOP_ORGANISM_ENTRIES: readonly LabEntryDef[] = [
  { id: 'shop-assistantLauncher', name: 'AssistantLauncher', layer: 'shop', tier: 'organisms', icon: 'MessageSquare', Sample: AssistantLauncherSample },
  { id: 'shop-assistantPanel', name: 'AssistantPanel', layer: 'shop', tier: 'organisms', icon: 'MessageSquare', Sample: AssistantPanelSample },
  { id: 'shop-bannersBlock', name: 'BannersBlock', layer: 'shop', tier: 'organisms', icon: 'Megaphone', Sample: BannersBlockSample },
  { id: 'shop-bookingSlotPicker', name: 'BookingSlotPicker', layer: 'shop', tier: 'organisms', icon: 'Clock', Sample: BookingSlotPickerSample },
  { id: 'shop-cartLines', name: 'CartLines', layer: 'shop', tier: 'organisms', icon: 'ShoppingCart', Sample: CartLinesSample },
  { id: 'shop-cartSummary', name: 'CartSummary', layer: 'shop', tier: 'organisms', icon: 'Wallet', Sample: CartSummarySample },
  { id: 'shop-categoryMenu', name: 'CategoryMenu', layer: 'shop', tier: 'organisms', icon: 'Layers', Sample: CategoryMenuSample },
  { id: 'shop-checkoutSummary', name: 'CheckoutSummary', layer: 'shop', tier: 'organisms', icon: 'Wallet', Sample: CheckoutSummarySample },
  { id: 'shop-contactBlock', name: 'ContactBlock', layer: 'shop', tier: 'organisms', icon: 'MessageSquare', Sample: ContactBlockSample },
  { id: 'shop-faqBlock', name: 'FaqBlock', layer: 'shop', tier: 'organisms', icon: 'Info', Sample: FaqBlockSample },
  { id: 'shop-filtersPanel', name: 'FiltersPanel', layer: 'shop', tier: 'organisms', icon: 'SlidersHorizontal', Sample: FiltersPanelSample },
  { id: 'shop-heroBanner', name: 'HeroBanner', layer: 'shop', tier: 'organisms', icon: 'Megaphone', Sample: HeroBannerSample },
  { id: 'shop-howItWorks', name: 'HowItWorks', layer: 'shop', tier: 'organisms', icon: 'Repeat', Sample: HowItWorksSample },
  { id: 'shop-miniCartDrawer', name: 'MiniCartDrawer', layer: 'shop', tier: 'organisms', icon: 'ShoppingCart', Sample: MiniCartDrawerSample },
  { id: 'shop-orderSummary', name: 'OrderSummary', layer: 'shop', tier: 'organisms', icon: 'ScrollText', Sample: OrderSummarySample },
  { id: 'shop-partnersBlock', name: 'PartnersBlock', layer: 'shop', tier: 'organisms', icon: 'Users', Sample: PartnersBlockSample },
  { id: 'shop-productGallery', name: 'ProductGallery', layer: 'shop', tier: 'organisms', icon: 'Package', Sample: ProductGallerySample },
  { id: 'shop-promoBanner', name: 'PromoBanner', layer: 'shop', tier: 'organisms', icon: 'Percent', Sample: PromoBannerSample },
  { id: 'shop-resultStates', name: 'ResultStates', layer: 'shop', tier: 'organisms', icon: 'Inbox', Sample: ResultStatesSample },
  { id: 'shop-sortSelect', name: 'SortSelect', layer: 'shop', tier: 'organisms', icon: 'ChevronDown', Sample: SortSelectSample },
  { id: 'shop-storeUnavailableState', name: 'StoreUnavailableState', layer: 'shop', tier: 'organisms', icon: 'WifiOff', Sample: StoreUnavailableStateSample },
  { id: 'shop-storyBlock', name: 'StoryBlock', layer: 'shop', tier: 'organisms', icon: 'ScrollText', Sample: StoryBlockSample },
  { id: 'shop-testimonialsBlock', name: 'TestimonialsBlock', layer: 'shop', tier: 'organisms', icon: 'MessageSquare', Sample: TestimonialsBlockSample },
];

export const SHOP_TEMPLATE_ENTRIES: readonly LabEntryDef[] = [
  { id: 'shop-checkoutLayout', name: 'CheckoutLayout', layer: 'shop', tier: 'templates', icon: 'Wallet', Sample: CheckoutLayoutSample },
  { id: 'shop-storeHomeLayout', name: 'StoreHomeLayout', layer: 'shop', tier: 'templates', icon: 'Store', Sample: StoreHomeLayoutSample },
];
