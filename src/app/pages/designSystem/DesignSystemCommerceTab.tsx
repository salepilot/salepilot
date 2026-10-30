import React, { useState } from 'react';
import { Button, Icon, Card, CardHeader, CardTitle, CardDescription, CardContent, AlertBanner, useToast } from '@/shared/ui';
import { Price, AvailabilityBadge, ProductImage, FilterChip, StoreLogo } from '@/shared/ui/commerce/atoms';
import { PriceBlock, QuantityStepper, AddToCartButton, Breadcrumbs, CartIndicator, OptionCardGroup, SearchEmptyState, CategoryCard, PolicyHighlight, ProductSpecifications } from '@/shared/ui/commerce/molecules';
import { CheckoutSummary } from '@/shared/ui/commerce/organisms/CheckoutSummary';
import { OrderSummary } from '@/shared/ui/commerce/organisms/OrderSummary';
import { MiniCartDrawer } from '@/shared/ui/commerce/organisms/MiniCartDrawer';
import { StoreUnavailableState } from '@/shared/ui/commerce/organisms/StoreUnavailableState';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { CatalogListingLayout } from '@/shared/ui/commerce/templates/CatalogListingLayout';
import { useTheme } from '@/shared/theme/ThemeContext';
import { StoreThemeProvider } from '@/shared/theme/StoreThemeProvider';
import { useTranslation } from '@/shared/i18n';
import { mapToMoney } from '@/shared/commerce/mappers';
import { DS_COMPONENT_TITLES, DS_CATEGORY_NAMES, DS_OPTION_GROUP_NAME, DS_SPEC_ROWS, DS_DELIVERY_OPTIONS, DS_CHECKOUT_CART, DS_ORDER_ITEMS, DS_ORDER_ADDRESS, DS_MINI_CART_ITEM, DS_BREADCRUMBS, DS_SAMPLE } from '../designSystemShowcase.constants';
import { toAllowedTypography, CHECKOUT_DEMO_STATE, SORT_DEMO, type CheckoutDemoState } from '../designSystemShowcase.constants';

export const DesignSystemCommerceTab: React.FC = () => {
  const { t } = useTranslation();
  const { showSuccess, showInfo } = useToast();
  const { primaryColor, logo, typography } = useTheme();
  const [commerceQuantity, setCommerceQuantity] = useState(1);
  const [commerceOption, setCommerceOption] = useState('');
  const [commerceCartCount, setCommerceCartCount] = useState(2);
  const [checkoutDemoState, setCheckoutDemoState] = useState<CheckoutDemoState>(CHECKOUT_DEMO_STATE.cart);
  const [miniCartDemoOpen, setMiniCartDemoOpen] = useState(false);
  const checkoutDemoShipping = checkoutDemoState === CHECKOUT_DEMO_STATE.cart ? null : 12000;
  const checkoutDemoTotal = checkoutDemoState === CHECKOUT_DEMO_STATE.server ? 9002000 : null;

  return (
        <div className="space-y-8 pt-2">

          <StoreThemeProvider
            theme={{
              primaryColor,
              typography: toAllowedTypography(typography),
              ...(logo ? { logoUrl: logo } : {}),
            }}
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6 space-y-8"
          >
            <section aria-labelledby="commerce-atoms" className="space-y-4">
              <div>
                <h2 id="commerce-atoms" className="text-xl font-bold text-[var(--color-text)]">{t('designSystem.commerce.atomsTitle')}</h2>
                <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.commerce.atomsDescription')}</p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.price}</CardTitle></CardHeader>
                  <CardContent>
                    <Price currentPrice={mapToMoney(8990000)} previousPrice={mapToMoney(11990000)} />
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.availability}</CardTitle></CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    <AvailabilityBadge status="in_stock" />
                    <AvailabilityBadge status="low_stock" quantity={3} />
                    <AvailabilityBadge status="out_of_stock" />
                    <AvailabilityBadge status="on_order" />
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.productImage}</CardTitle></CardHeader>
                  <CardContent className="grid grid-cols-2 gap-3">
                    <ProductImage src="/assets/brand/salepilot-mark-light.png" alt={DS_SAMPLE.productAlt} className="rounded-xl" />
                    <ProductImage src="" alt={DS_SAMPLE.missingImageAlt} className="rounded-xl" />
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.filterChip}</CardTitle></CardHeader>
                  <CardContent className="flex flex-wrap items-center gap-2">
                    <FilterChip label={t('designSystem.commerce.filterSize')} onRemove={() => showInfo(t('designSystem.commerce.filterRemoved'))} />
                    <FilterChip label={t('designSystem.commerce.filterAvailable')} onRemove={() => showInfo(t('designSystem.commerce.filterRemoved'))} />
                  </CardContent>
                </Card>
  
                <Card className="lg:col-span-2">
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.storeLogo}</CardTitle></CardHeader>
                  <CardContent className="flex flex-wrap items-center gap-6">
                    <StoreLogo businessName={DS_SAMPLE.businessName} fallbackLabel={DS_SAMPLE.fallbackLabel} />
                    <span className="text-xs text-[var(--color-text-muted)]">{t('designSystem.commerce.storeLogoNote')}</span>
                  </CardContent>
                </Card>
              </div>
            </section>
  
            <section aria-labelledby="commerce-molecules" className="space-y-4">
              <div>
                <h2 id="commerce-molecules" className="text-xl font-bold text-[var(--color-text)]">{t('designSystem.commerce.moleculesTitle')}</h2>
                <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.commerce.moleculesDescription')}</p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.priceBlock}</CardTitle></CardHeader>
                  <CardContent>
                    <PriceBlock price={mapToMoney(8990000)} originalPrice={mapToMoney(11990000)} />
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.quantity}</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    <QuantityStepper quantity={commerceQuantity} min={1} max={10} onChange={setCommerceQuantity} />
                    <AddToCartButton status="idle" onClick={() => showSuccess(t('designSystem.commerce.productAdded'))} />
                    <div className="flex flex-wrap items-center gap-2">
                      <AddToCartButton status="loading" onClick={() => undefined} hideIcon />
                      <AddToCartButton status="success" onClick={() => undefined} hideIcon />
                      <AddToCartButton status="error" onClick={() => undefined} hideIcon />
                    </div>
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.breadcrumbs}</CardTitle></CardHeader>
                  <CardContent>
                    <Breadcrumbs items={DS_BREADCRUMBS} />
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.cartIndicator}</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-3">
                      <CartIndicator count={commerceCartCount} onClick={() => setCommerceCartCount((count) => count + 1)} />
                      <span className="text-xs text-[var(--color-text-muted)]">{t('designSystem.commerce.cartHint')}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <CategoryCard name={DS_CATEGORY_NAMES.toys} count={12} onClick={() => showInfo(t('designSystem.commerce.categorySelected'))} />
                      <CategoryCard name={DS_CATEGORY_NAMES.construction} count={8} onClick={() => showInfo(t('designSystem.commerce.categorySelected'))} />
                    </div>
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.optionCardGroup}</CardTitle></CardHeader>
                  <CardContent>
                    <OptionCardGroup
                      name={DS_OPTION_GROUP_NAME}
                      legend={t('designSystem.commerce.deliveryLegend')}
                      options={DS_DELIVERY_OPTIONS}
                      selectedValue={commerceOption}
                      onSelect={setCommerceOption}
                      emptyMessage={t('designSystem.commerce.deliveryEmpty')}
                      loadingMessage={t('designSystem.commerce.deliveryLoading')}
                    />
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.searchEmpty}</CardTitle></CardHeader>
                  <CardContent>
                    <SearchEmptyState
                      query={DS_SAMPLE.searchQuery}
                      onClearFilters={() => showInfo(t('designSystem.commerce.filtersCleared'))}
                      onGoHome={() => showInfo(t('designSystem.commerce.goHome'))}
                    />
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.policy}</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    <PolicyHighlight
                      icon={<Icon name="Package" className="w-6 h-6" />}
                      title={t('designSystem.commerce.policyShippingTitle')}
                      text={t('designSystem.commerce.policyShippingText')}
                    />
                    <PolicyHighlight
                      variant="inline"
                      icon={<Icon name="RefreshCw" className="w-5 h-5" />}
                      title={t('designSystem.commerce.policyReturnsTitle')}
                      text={t('designSystem.commerce.policyReturnsText')}
                    />
                  </CardContent>
                </Card>
  
                <Card>
                  <CardHeader><CardTitle>{DS_COMPONENT_TITLES.specifications}</CardTitle></CardHeader>
                  <CardContent>
                    <ProductSpecifications title={t('designSystem.commerce.specsTitle')} rows={DS_SPEC_ROWS} />
                  </CardContent>
                </Card>
  
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle>{DS_COMPONENT_TITLES.alert}</CardTitle>
                    <CardDescription>{t('designSystem.commerce.alertCardDescription')}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <AlertBanner
                      variant="warning"
                      title={t('designSystem.commerce.alertTitle')}
                      description={t('designSystem.commerce.alertDescription')}
                      onDismiss={() => showInfo(t('designSystem.commerce.alertClosed'))}
                      dismissLabel={t('designSystem.commerce.alertDismiss')}
                    >
                      <Button size="sm" variant="outline" onClick={() => showInfo(t('designSystem.commerce.alertRefreshed'))}>
                        <Icon name="RefreshCw" className="w-3.5 h-3.5" />
                        {t('designSystem.commerce.alertRefresh')}
                      </Button>
                    </AlertBanner>
                    <AlertBanner
                      variant="info"
                      title={t('designSystem.commerce.alertInfoTitle')}
                      description={t('designSystem.commerce.alertInfoDescription')}
                    />
                  </CardContent>
                </Card>
              </div>
            </section>
  
            <section aria-labelledby="commerce-organisms" className="space-y-4">
              <div>
                <h2 id="commerce-organisms" className="text-xl font-bold text-[var(--color-text)]">{t('designSystem.commerce.organismsTitle')}</h2>
                <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.commerce.organismsDescription')}</p>
              </div>
  
              <Card>
                <CardHeader>
                  <CardTitle>{DS_COMPONENT_TITLES.checkoutSummary}</CardTitle>
                  <CardDescription>{t('designSystem.commerce.checkoutDescription')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant={checkoutDemoState === CHECKOUT_DEMO_STATE.cart ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.cart)}
                    >
                      {t('designSystem.commerce.checkoutCartState')}
                    </Button>
                    <Button
                      variant={checkoutDemoState === CHECKOUT_DEMO_STATE.pending ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.pending)}
                    >
                      {t('designSystem.commerce.checkoutPendingState')}
                    </Button>
                    <Button
                      variant={checkoutDemoState === CHECKOUT_DEMO_STATE.server ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.server)}
                    >
                      {t('designSystem.commerce.checkoutServerState')}
                    </Button>
                  </div>
                  <div className="max-w-md">
                    <CheckoutSummary
                      cart={DS_CHECKOUT_CART}
                      shippingCostCop={checkoutDemoShipping}
                      totalCop={checkoutDemoTotal}
                      {...(checkoutDemoState !== CHECKOUT_DEMO_STATE.cart
                        ? { deliveryEta: DS_SAMPLE.deliveryEta }
                        : {})}
                    />
                  </div>
                </CardContent>
              </Card>
  
              <Card>
                <CardHeader>
                  <CardTitle>{DS_COMPONENT_TITLES.orderSummary}</CardTitle>
                  <CardDescription>{t('designSystem.commerce.orderDescription')}</CardDescription>
                </CardHeader>
                <CardContent>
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
                </CardContent>
              </Card>
  
              <Card>
                <CardHeader>
                  <CardTitle>{DS_COMPONENT_TITLES.catalogListing}</CardTitle>
                  <CardDescription>{t('designSystem.commerce.listingDescription')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <CatalogListingLayout
                    title={t('designSystem.commerce.listingTitle')}
                    breadcrumb={<Breadcrumbs items={DS_BREADCRUMBS} />}
                    loadingLabel={t('designSystem.commerce.listingLoading')}
                    errorTitle={t('designSystem.commerce.listingError')}
                    products={[]}
                    facets={[]}
                    isLoading={false}
                    error={null}
                    hasNextPage={false}
                    isFetchingNextPage={false}
                    onRetry={() => undefined}
                    onLoadMore={() => undefined}
                    sort={SORT_DEMO}
                    onSortChange={() => undefined}
                    activeFilters={{}}
                    onFilterChange={() => undefined}
                    onClearFilters={() => undefined}
                    focusHeading={false}
                    emptyState={
                      <ResultStates
                        type="no-results"
                        title={t('designSystem.commerce.listingEmptyTitle')}
                        description={t('designSystem.commerce.listingEmptyDescription')}
                      />
                    }
                  />
                </CardContent>
              </Card>
  
              <Card>
                <CardHeader>
                  <CardTitle>{DS_COMPONENT_TITLES.miniCart}</CardTitle>
                  <CardDescription>{t('designSystem.commerce.miniCartDescription')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="primary" onClick={() => setMiniCartDemoOpen(true)}>
                    {t('designSystem.commerce.openMiniCart')}
                  </Button>
                </CardContent>
              </Card>
  
              <MiniCartDrawer
                isOpen={miniCartDemoOpen}
                onClose={() => setMiniCartDemoOpen(false)}
                addedItem={DS_MINI_CART_ITEM}
                cartTotal={mapToMoney(8990000)}
                totalItemsCount={2}
                onViewCart={() => showInfo(t('designSystem.commerce.miniCartView'))}
              />
  
              <Card>
                <CardHeader>
                  <CardTitle>{DS_COMPONENT_TITLES.unavailable}</CardTitle>
                  <CardDescription>{t('designSystem.commerce.unavailableDescription')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <StoreUnavailableState variant="inline" headingLevel="h2" />
                </CardContent>
              </Card>
            </section>
          </StoreThemeProvider>
        </div>
  );
};
