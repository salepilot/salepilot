import React, { useState } from 'react';
import { Button, Icon, SegmentedControl, useToast } from '@/shared/ui';
import { CartIndicator, OptionCardGroup } from '@/shared/ui/commerce/molecules';
import { CartLines } from '@/shared/ui/commerce/organisms/CartLines';
import { CartSummary } from '@/shared/ui/commerce/organisms/CartSummary';
import { CheckoutSummary } from '@/shared/ui/commerce/organisms/CheckoutSummary';
import { MiniCartDrawer } from '@/shared/ui/commerce/organisms/MiniCartDrawer';
import { OrderSummary } from '@/shared/ui/commerce/organisms/OrderSummary';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { mapToMoney } from '@/shared/commerce/mappers';
import { useTranslation } from '@/shared/i18n';
import {
  CHECKOUT_DEMO_STATE,
  DS_COMPONENT_TITLES,
  DS_CHECKOUT_CART,
  DS_DELIVERY_OPTIONS,
  DS_LAYERS,
  DS_MINI_CART_ITEM,
  DS_OPTION_GROUP_NAME,
  DS_ORDER_ADDRESS,
  DS_ORDER_ITEMS,
  DS_SAMPLE,
  type CheckoutDemoState,
} from '../../../designSystemShowcase.constants';
import { DS_SAMPLE_CART_LINES } from '../../organismSamples.constants';
import { DsBlock, DsGroup, DsSample } from '../../DsBlock';

/** Carrito, checkout y confirmación del pedido. */
const DS_COUPON_CODE = 'BIENVENIDA10';
const DS_COUPON_DISCOUNT_COP = 500000;
/** Destino de «Cambiar en el carrito» en la vista de ejemplo. */
const DS_CART_HREF = '#';

export const StoreCheckoutGroup: React.FC = () => {
  const { t } = useTranslation();
  const { showInfo } = useToast();
  const [lines, setLines] = useState(DS_SAMPLE_CART_LINES);
  const [cartCount, setCartCount] = useState(2);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [option, setOption] = useState('');
  const [galleryOption, setGalleryOption] = useState('');
  const [demoState, setDemoState] = useState<CheckoutDemoState>(CHECKOUT_DEMO_STATE.cart);

  const subtotal = lines.reduce((total, line) => total + (line.totalPriceCop ?? 0), 0);
  const shipping = demoState === CHECKOUT_DEMO_STATE.cart ? null : 12000;
  const total = demoState === CHECKOUT_DEMO_STATE.server ? 9002000 : null;
  const demoOptions = [
    { value: CHECKOUT_DEMO_STATE.cart, label: t('designSystem.commerce.checkoutCartState') },
    { value: CHECKOUT_DEMO_STATE.pending, label: t('designSystem.commerce.checkoutPendingState') },
    { value: CHECKOUT_DEMO_STATE.server, label: t('designSystem.commerce.checkoutServerState') },
  ];

  return (
    <DsGroup id="store-checkout" title={t('designSystem.store.checkout.title')} description={t('designSystem.store.checkout.description')}>
      <DsBlock title={t('designSystem.organismSamples.cartTitle')} description={t('designSystem.organismSamples.cartDescription')} layers={[DS_LAYERS.organism]}>
        <div className={`${RESPONSIVE_GRID.split} items-start`}>
          <div className="lg:col-span-2">
            <CartLines
              lines={lines}
              onQuantityChange={(id, quantity) =>
                setLines((current) => current.map((line) => (line.id === id ? { ...line, quantity, totalPriceCop: (line.unitPriceCop ?? 0) * quantity } : line)))
              }
              onRemove={(id) => setLines((current) => current.filter((line) => line.id !== id))}
            />
          </div>
          <CartSummary subtotal={mapToMoney(subtotal)} total={mapToMoney(subtotal)} taxIncluded onCheckout={() => undefined} />
        </div>
        <DsSample title={t('designSystem.organismSamples.cartBlockedTitle')} description={t('designSystem.organismSamples.cartBlockedDescription')}>
          <div className="max-w-sm">
            <CartSummary
              subtotal={mapToMoney(subtotal)}
              total={mapToMoney(subtotal)}
              taxIncluded
              shippingText={t('storefront.cart.freeShippingTag')}
              checkoutBlockedReason={t('storefront.cart.minimumBlocked')}
              onCheckout={() => undefined}
            />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.organismSamples.cartDiscountTitle')} description={t('designSystem.organismSamples.cartDiscountDescription')}>
          <div className="max-w-sm">
            <CartSummary
              subtotal={mapToMoney(subtotal + DS_COUPON_DISCOUNT_COP)}
              total={mapToMoney(subtotal)}
              taxIncluded
              discountCop={DS_COUPON_DISCOUNT_COP}
              couponCode={DS_COUPON_CODE}
              onCheckout={() => undefined}
            />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.organismSamples.cartNoticeTitle')} description={t('designSystem.organismSamples.cartNoticeDescription')}>
          <div className="max-w-sm">
            <CartSummary
              subtotal={mapToMoney(subtotal)}
              total={mapToMoney(subtotal)}
              taxIncluded
              couponNotice={t('storefront.cart.coupon.noticeMinimumNotMet')}
              onCheckout={() => undefined}
            />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.organismSamples.cartInlineTitle')} description={t('designSystem.organismSamples.cartInlineDescription')}>
          <div className="max-w-sm">
            <CartSummary
              variant="inline"
              subtotal={mapToMoney(subtotal + DS_COUPON_DISCOUNT_COP)}
              total={mapToMoney(subtotal)}
              taxIncluded
              discountCop={DS_COUPON_DISCOUNT_COP}
              couponCode={DS_COUPON_CODE}
              onCheckout={() => undefined}
            />
          </div>
        </DsSample>
        {lines.length === 0 && (
          <Button variant="outline" size="sm" onClick={() => setLines(DS_SAMPLE_CART_LINES)}>
            <Icon name="RotateCcw" size={14} />
            <span>{t('designSystem.organismSamples.reset')}</span>
          </Button>
        )}
      </DsBlock>

      <DsBlock title={DS_COMPONENT_TITLES.miniCart} description={t('designSystem.commerce.miniCartDescription')} layers={[DS_LAYERS.molecule, DS_LAYERS.organism]}>
        <DsSample title={DS_COMPONENT_TITLES.cartOnly} description={t('designSystem.commerce.cartHint')}>
          <CartIndicator count={cartCount} onClick={() => setCartCount((count) => count + 1)} />
        </DsSample>
        <Button variant="primary" onClick={() => setMiniCartOpen(true)}>{t('designSystem.commerce.openMiniCart')}</Button>
        <MiniCartDrawer
          isOpen={miniCartOpen}
          onClose={() => setMiniCartOpen(false)}
          addedItem={DS_MINI_CART_ITEM}
          cartTotal={mapToMoney(8990000)}
          totalItemsCount={2}
          onViewCart={() => showInfo(t('designSystem.commerce.miniCartView'))}
        />
      </DsBlock>

      <DsBlock title={DS_COMPONENT_TITLES.optionCardGroup} description={t('designSystem.store.checkout.optionsDescription')} layers={[DS_LAYERS.molecule]}>
        <OptionCardGroup
          name={DS_OPTION_GROUP_NAME}
          legend={t('designSystem.commerce.deliveryLegend')}
          options={DS_DELIVERY_OPTIONS}
          selectedValue={option}
          onSelect={setOption}
          emptyMessage={t('designSystem.commerce.deliveryEmpty')}
          loadingMessage={t('designSystem.commerce.deliveryLoading')}
        />
      </DsBlock>

      <DsBlock title={DS_COMPONENT_TITLES.optionCardGroup} description={t('designSystem.store.checkout.galleryDescription')} layers={[DS_LAYERS.molecule]}>
        <OptionCardGroup
          name={`${DS_OPTION_GROUP_NAME}Gallery`}
          legend={t('designSystem.commerce.deliveryLegend')}
          options={DS_DELIVERY_OPTIONS.map((item, index) => ({
            ...item,
            preview: (
              <svg viewBox="0 0 120 60" className="block h-auto w-full">
                <rect x="8" y="8" width="104" height={index === 0 ? 14 : 28} rx="2" className="fill-[var(--color-primary)] opacity-80" />
                <rect x="8" y="34" width="48" height="18" rx="2" className="fill-[var(--color-border)]" />
              </svg>
            ),
          }))}
          selectedValue={galleryOption}
          onSelect={setGalleryOption}
          emptyMessage={t('designSystem.commerce.deliveryEmpty')}
          loadingMessage={t('designSystem.commerce.deliveryLoading')}
        />
      </DsBlock>

      <DsBlock title={DS_COMPONENT_TITLES.checkoutSummary} description={t('designSystem.commerce.checkoutDescription')} layers={[DS_LAYERS.organism]}>
        <SegmentedControl
          options={demoOptions}
          value={demoState}
          onChange={setDemoState}
          label={t('designSystem.store.checkout.stateLabel')}
          semantics="pressed"
        />
        <div className="max-w-md">
          <CheckoutSummary
            cart={DS_CHECKOUT_CART}
            shippingCostCop={shipping}
            totalCop={total}
            {...(demoState !== CHECKOUT_DEMO_STATE.cart ? { deliveryEta: DS_SAMPLE.deliveryEta } : {})}
          />
        </div>
        <div className="max-w-md">
          <CheckoutSummary
            cart={DS_CHECKOUT_CART}
            shippingCostCop={shipping}
            discountCop={DS_COUPON_DISCOUNT_COP}
            couponCode={DS_COUPON_CODE}
            changeCouponHref={DS_CART_HREF}
            totalCop={Math.max((total ?? 0) - DS_COUPON_DISCOUNT_COP, 0)}
            {...(demoState !== CHECKOUT_DEMO_STATE.cart ? { deliveryEta: DS_SAMPLE.deliveryEta } : {})}
          />
        </div>
      </DsBlock>

      <DsBlock title={DS_COMPONENT_TITLES.orderSummary} description={t('designSystem.commerce.orderDescription')} layers={[DS_LAYERS.organism]}>
        <div className="max-w-md">
          <OrderSummary
            items={DS_ORDER_ITEMS}
            taxAmountCop={1436000}
            shippingCostCop={12000}
            totalCop={9002000}
            paymentStatusLabel={t('designSystem.commerce.orderPayment')}
            shippingAddress={DS_ORDER_ADDRESS}
          />
        </div>
        <div className="max-w-md">
          <OrderSummary
            items={DS_ORDER_ITEMS}
            taxAmountCop={1436000}
            shippingCostCop={12000}
            discountCop={DS_COUPON_DISCOUNT_COP}
            couponCode={DS_COUPON_CODE}
            totalCop={9002000 - DS_COUPON_DISCOUNT_COP}
            paymentStatusLabel={t('designSystem.commerce.orderPayment')}
            shippingAddress={DS_ORDER_ADDRESS}
          />
        </div>
      </DsBlock>

      <DsBlock title={DS_COMPONENT_TITLES.checkoutLayout} description={t('designSystem.samples.commerce.checkoutLayoutDescription')} layers={[DS_LAYERS.template]}>
        <div className="rounded-2xl border border-dashed border-[var(--color-border)]">
          <CheckoutLayout>
            <p className="text-sm text-[var(--color-text)]">{t('designSystem.samples.commerce.checkoutContent')}</p>
          </CheckoutLayout>
        </div>
      </DsBlock>
    </DsGroup>
  );
};
