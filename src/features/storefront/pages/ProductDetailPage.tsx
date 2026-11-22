import { ASSISTANT_ANALYTICS_SOURCE, STORE_EVENTS } from '@/shared/analytics/events.constants';
import { Icon } from '@/shared/ui';
import { storePath, useBackNavigation } from '@/shared/navigation';
import { firstParagraph } from '@/shared/commerce/policies';
import { STORE_SEARCH_PARAMS } from '../hooks/store.constants';
import { classifyCartError } from '../model/cartConflict';
import { useStoreAppearanceConfig } from '../hooks/useStoreAppearanceConfig';
import { useStoreProductTemplate } from '../hooks/useStoreProductTemplate';
import { useIsInView } from '../hooks/useIsInView';
import { ProductStickyBar } from '../components/ProductStickyBar';
import { ProductBuyBox } from '../components/ProductBuyBox';
import { ProductDescriptionSection } from '../components/ProductDescriptionSection';
import { ProductDetailSkeleton, ProductNotFound } from '../components/ProductDetailStates';
import { useProductSeoDescription } from '../hooks/useProductSeoDescription';
import { ExtensionSlot } from '../components/ExtensionSlot';
import { buildProductJsonLd } from '../hooks/schemaOrg.constants';
import React, { useEffect, useState, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useProduct, useProducts, useCart, useStoreConfig } from '@/shared/commerce/hooks';
import { usePreviewMode } from '@/shared/commerce/previewMode';
import { useAssistantUi } from '@/shared/commerce/assistantUi';
import { AddToCartButton } from '@/shared/ui/commerce/molecules/AddToCartButton';
import { Breadcrumbs } from '@/shared/ui/commerce/molecules/Breadcrumbs';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { MiniCartDrawer } from '@/shared/ui/commerce/organisms/MiniCartDrawer';
import { Button } from '@/shared/ui/atoms/Button';
import { JsonLd } from '@/shared/ui/commerce/atoms/JsonLd';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { analytics } from '@/shared/analytics';
import { mapToMoney } from '@/shared/commerce/mappers';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { ApiError } from '@/shared/api';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { POLICY_ICONS, PRODUCT_POLICY_KEYS, STOCK_FALLBACK_MAX_QUANTITY } from './productDetail.constants';
import { SECTION_TYPES, TemplateRenderer } from '@/shared/storefront-theme';
import { HERO_VARIANT } from '@/shared/ui/commerce/templates/StoreHomeLayout';

export const ProductDetailPage: React.FC = () => {
  const { t } = useTranslation();
  const appearance = useStoreAppearanceConfig();
  const template = useStoreProductTemplate();
  const isPreview = usePreviewMode();
  // La acción principal (agregar o reservar): cuando sale de la vista, en móvil aparece la barra fija.
  const { ref: primaryActionRef, element: primaryAction, isInView: isPrimaryActionInView } = useIsInView<HTMLDivElement>();
  const { slug } = useParams<{ slug: string }>();
  const { goBack } = useBackNavigation();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: product, isLoading, error, refetch } = useProduct(slug || '');
  const { data: config } = useStoreConfig();
  const { cart, addToCart, isAddingToCart } = useCart();
  const { open: openAssistant, setContext: setAssistantContext } = useAssistantUi();

  // La ficha comparte el producto visible con el asesor global (cabecera y atajo de la ficha).
  useEffect(() => {
    setAssistantContext(product ? { product } : null);
  }, [product, setAssistantContext]);

  useEffect(() => () => setAssistantContext(null), [setAssistantContext]);

  const handleOpenAssistant = () => {
    analytics.track(STORE_EVENTS.assistantOpen, {
      source: ASSISTANT_ANALYTICS_SOURCE.product,
      product_id: product?.id,
    });
    openAssistant();
  };

  const selectedVariantIdFromUrl = searchParams.get(STORE_SEARCH_PARAMS.variant) || undefined;
  const assistantConversationId = searchParams.get(STORE_SEARCH_PARAMS.conversationId);
  // Con una sola variante (producto simple) no hay nada que elegir: se usa esa.
  const soleVariantId = product?.variants?.length === 1 ? product.variants[0]?.id : undefined;
  // La variante elegida vive en la URL: es la única fuente de verdad.
  const selectedVariantId = selectedVariantIdFromUrl ?? soleVariantId;
  const [requestedQuantity, setQuantity] = useState<number>(1);
  const [addError, setAddError] = useState<TranslationKey | null>(null);
  const [variantError, setVariantError] = useState<string | null>(null);

  const [isMiniCartOpen, setIsMiniCartOpen] = useState(false);
  const [lastAddedItem, setLastAddedItem] = useState<{
    name: string;
    imageUrl?: string | undefined;
    variantName?: string | undefined;
    quantity: number;
    price: ReturnType<typeof mapToMoney>;
  } | null>(null);

  const variantSelectorRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isSubmittingRef = useRef<boolean>(false);

  // Mientras carga no se marca «no encontrado»; el formato es siempre «X | Negocio».
  const businessLabel = config?.businessName || t('storefront.header.title');
  const title = product
    ? `${product.seoTitle || product.name} | ${businessLabel}`
    : `${isLoading ? t('common.loading') : t('storefront.product.notFound')} | ${businessLabel}`;
  useRouteFocusAndTitle(title, headingRef);

  useProductSeoDescription(product?.seoDescription);


  // Track view_item analytics
  useEffect(() => {
    if (product) {
      analytics.track(STORE_EVENTS.viewItem, {
        product_id: product.id,
        product_name: product.name,
      });
    }
  }, [product]);

  // Related products query
  const categorySlug = product?.category?.slug;
  const { data: relatedData } = useProducts(categorySlug ? { category: categorySlug } : undefined);
  const relatedProducts = (relatedData?.items || []).filter((p) => p.id !== product?.id).slice(0, 4);

  // Determine active variant & pricing
  // Solo hay elección cuando hay más de una variante.
  const hasVariants = Boolean(product?.variants && product.variants.length > 1);
  const activeVariant = product?.variants?.find((v) => v.id === selectedVariantId);

  const currentPriceAmount = activeVariant?.price?.amount ?? product?.priceCop ?? 0;
  const previousPriceAmount = product?.previousPriceCop ?? undefined;

  const currentPriceMoney = mapToMoney(currentPriceAmount);
  const previousPriceMoney = previousPriceAmount ? mapToMoney(previousPriceAmount) : undefined;

  const maxStock = activeVariant ? activeVariant.stock : product?.stock ?? STOCK_FALLBACK_MAX_QUANTITY;
  // Al cambiar de variante la cantidad nunca supera el inventario de la elegida.
  const quantity = Math.max(1, Math.min(requestedQuantity, maxStock));

  // Availability logic: if active variant is chosen, use its stock. Otherwise use overall product availability.
  const isAvailable = hasVariants
    ? activeVariant
      ? activeVariant.stock > 0
      : Boolean(product?.isAvailable)
    : Boolean(product?.isAvailable);

  const handleSelectVariant = (vId: string) => {
    setVariantError(null);
    setAddError(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(STORE_SEARCH_PARAMS.variant, vId);
      return next;
    });
  };

  const handleAddToCart = async () => {
    if (!product || isSubmittingRef.current || isAddingToCart) return;

    // Validation: if product has variants, one must be selected!
    if (hasVariants && !selectedVariantId) {
      setVariantError(t('storefront.product.selectVariantError'));
      if (variantSelectorRef.current) {
        variantSelectorRef.current.focus();
      }
      return;
    }

    isSubmittingRef.current = true;
    setAddError(null);

    try {
      await addToCart({
        productId: product.id,
        variantId: selectedVariantId,
        quantity,
      });

      setLastAddedItem({
        name: product.name,
        imageUrl: product.imageUrl || product.images?.[0]?.url,
        variantName: activeVariant?.name,
        quantity,
        price: mapToMoney(currentPriceAmount * quantity),
      });

      setIsMiniCartOpen(true);
    } catch (error: unknown) {
      // Un 409 de precio no es falta de inventario (R10-TI-09).
      const kind = classifyCartError(error);
      setAddError(kind === 'stock' ? 'storefront.product.addErrorStock' : kind === 'price' ? 'storefront.product.addErrorPrice' : 'storefront.product.addError');
    } finally {
      isSubmittingRef.current = false;
    }
  };

  // 1. Loading State
  const policyBadges = config
    ? [
        { key: PRODUCT_POLICY_KEYS.returns, name: POLICY_ICONS.returns, title: t('storefront.footer.returns'), text: firstParagraph(config.policies.returns) },
        { key: PRODUCT_POLICY_KEYS.warranty, name: POLICY_ICONS.warranty, title: t('storefront.footer.warranty'), text: firstParagraph(config.policies.warranty) },
      ].filter((badge) => badge.text !== '')
    : [];

  const productLd = product
    ? buildProductJsonLd({
        name: product.name,
        descriptionHtml: product.descriptionHtml,
        image: product.imageUrl || product.images?.[0]?.url,
        sku: product.id,
        price: currentPriceAmount,
        isAvailable,
      })
    : null;

  if (isLoading) return <ProductDetailSkeleton />;

  // 2. Error de carga (servidor o red): se distingue de un producto que no existe.
  if (error && !(error instanceof ApiError && error.status === 404)) {
    return (
      <div className="py-10">
        <h1 ref={headingRef} tabIndex={-1} className="sr-only focus:outline-none">
          {t('storefront.product.loadError')}
        </h1>
        <ResultStates type="error" title={t('storefront.product.loadError')} error={error} onRetry={() => void refetch()} />
      </div>
    );
  }

  // 3. 404 / producto inexistente
  if (error || !product) return <ProductNotFound headingRef={headingRef} onBack={() => goBack(storePath.home())} />;

  const galleryImages = product.images && product.images.length > 0
    ? product.images
    : [{ url: product.imageUrl || '', alt: product.name }];

  const totalCartItemsCount = cart?.lines?.reduce((acc, item) => acc + item.quantity, 0) || 0;

  // Bloque de compra compartido por la ficha clásica y por `templates.product`.
  const productInfo = (
    <ProductBuyBox
      product={product}
      galleryImages={galleryImages}
      headingRef={headingRef}
      variantSelectorRef={variantSelectorRef}
      primaryActionRef={primaryActionRef}
      currentPriceMoney={currentPriceMoney}
      previousPriceMoney={previousPriceMoney}
      isAvailable={isAvailable}
      hasVariants={hasVariants}
      taxIncluded={config?.taxIncluded === true}
      selectedVariantId={selectedVariantId}
      variantError={variantError}
      assistantConversationId={assistantConversationId}
      quantity={quantity}
      maxStock={maxStock}
      addError={addError}
      isPreview={isPreview}
      isAddingToCart={isAddingToCart}
      showAssistant={config?.assistant.enabled !== false}
      policyBadges={policyBadges}
      onSelectVariant={handleSelectVariant}
      onQuantityChange={setQuantity}
      onDismissAddError={() => setAddError(null)}
      onAddToCart={handleAddToCart}
      onOpenAssistant={handleOpenAssistant}
    />
  );

  const breadcrumbs = (
    <Breadcrumbs
      items={[
        { label: t('storefront.product.backToHome'), href: storePath.home() },
        ...(product.category ? [{ label: product.category.name, href: storePath.category(product.category.slug) }] : []),
        { label: product.name },
      ]}
    />
  );

  const stickyBar = isAvailable && !isPrimaryActionInView ? (
    <ProductStickyBar price={currentPriceMoney} originalPrice={previousPriceMoney} taxIncluded={config?.taxIncluded === true}>
      {product.booking ? (
        <Button
          variant="primary"
          size="lg"
          className="w-full"
          onClick={() => primaryAction?.scrollIntoView({ block: 'center' })}
        >
          <Icon name="CalendarClock" size={16} />
          <span>{t('storefront.product.stickyBook')}</span>
        </Button>
      ) : (
        <AddToCartButton
          status={isPreview ? 'disabled' : isAddingToCart ? 'loading' : 'idle'}
          reason={isPreview ? t('storefront.preview.purchaseDisabled') : undefined}
          onClick={handleAddToCart}
          className="w-full py-3"
        />
      )}
    </ProductStickyBar>
  ) : null;

  const miniCart = (
    <MiniCartDrawer
      isOpen={isMiniCartOpen}
      onClose={() => setIsMiniCartOpen(false)}
      addedItem={lastAddedItem}
      cartTotal={cart ? mapToMoney(cart.totalCop) : undefined}
      totalItemsCount={totalCartItemsCount}
    />
  );

  if (template) {
    return (
      <div className="space-y-10 pb-24 lg:pb-0">
        {productLd && <JsonLd data={productLd} />}
        {breadcrumbs}
        <TemplateRenderer
          document={template}
          data={{ products: relatedProducts, categories: [] }}
          context={{
            businessName: config?.businessName || t('storefront.header.title'),
            contact: config?.legalData
              ? {
                  phone: config.legalData.phone,
                  email: config.legalData.supportEmail,
                  address: config.legalData.address,
                }
              : null,
            policies: null,
            onExplore: () => undefined,
            onCategory: () => undefined,
            titleRef: headingRef,
            isServices: appearance.templateId === 'services',
            hasAccent: appearance.colors.accent !== null,
            heroVariant: appearance.heroVariant === 'template' ? HERO_VARIANT[appearance.templateId] : appearance.heroVariant,
            categoryVariant: appearance.templateId === 'essential' ? 'tile' : 'chip',
            featuredGrid: RESPONSIVE_GRID.storeCatalog,
            product,
            productPage: { info: productInfo },
          }}
          primarySectionType={SECTION_TYPES.productInfo}
          fallbackHeading={product.name}
        />
        <ExtensionSlot slot="product_end" />
        {stickyBar}
        {miniCart}
      </div>
    );
  }

  return (
    <div className="space-y-10 pb-24 lg:pb-0">
      {productLd && <JsonLd data={productLd} />}
      {breadcrumbs}

      {productInfo}

      <ProductDescriptionSection product={product} />

      <ExtensionSlot slot="product_end" />

      {/* Related Products Section */}
      {appearance.product.showRelated && relatedProducts.length > 0 && (
        <div className="space-y-6 pt-10">
          <h2 className="text-xl font-bold text-[var(--color-text)]">{t('storefront.product.relatedProducts')}</h2>
          <ProductGrid products={relatedProducts} />
        </div>
      )}

      {stickyBar}

      {miniCart}

    </div>
  );
};
