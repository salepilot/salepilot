import { ASSISTANT_ANALYTICS_SOURCE, STORE_EVENTS } from '@/shared/analytics/events.constants';
import { Icon } from '@/shared/ui';
import { storePath, useBackNavigation } from '@/shared/navigation';
import { firstParagraph, policyPath } from '@/shared/commerce/policies';
import { CART_ERROR_CODES, STORE_SEARCH_PARAMS } from '../hooks/store.constants';
import { readErrorInfo } from '../hooks/errorInfo';
import { useStoreAppearanceConfig } from '../hooks/useStoreAppearanceConfig';
import { useStoreProductTemplate } from '../hooks/useStoreProductTemplate';
import { useIsInView } from '../hooks/useIsInView';
import { ProductStickyBar } from '../components/ProductStickyBar';
import { ExtensionSlot } from '../components/ExtensionSlot';
import { buildProductJsonLd } from '../hooks/schemaOrg.constants';
import React, { useEffect, useState, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useProduct, useProducts, useCart, useStoreConfig } from '@/shared/commerce/hooks';
import { usePreviewMode } from '@/shared/commerce/previewMode';
import { useAssistantUi } from '@/shared/commerce/assistantUi';
import { ProductGallery } from '@/shared/ui/commerce/organisms/ProductGallery';
import { PriceBlock } from '@/shared/ui/commerce/molecules/PriceBlock';
import { VariantSelector } from '@/shared/ui/commerce/molecules/VariantSelector';
import { QuantityStepper } from '@/shared/ui/commerce/molecules/QuantityStepper';
import { AddToCartButton } from '@/shared/ui/commerce/molecules/AddToCartButton';
import { BookingPanel } from '../components/booking/BookingPanel';
import { Breadcrumbs } from '@/shared/ui/commerce/molecules/Breadcrumbs';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { ProductSpecifications } from '@/shared/ui/commerce/molecules/ProductSpecifications';
import { AvailabilityBadge } from '@/shared/ui/commerce/atoms/AvailabilityBadge';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { LegalNotice } from '@/shared/ui/commerce/organisms/LegalNotice';
import { ProductCard } from '@/shared/ui/commerce/organisms/ProductCard';
import { MiniCartDrawer } from '@/shared/ui/commerce/organisms/MiniCartDrawer';
import { SafeHtml } from '@/shared/ui/atoms/SafeHtml';
import { Button } from '@/shared/ui/atoms/Button';
import { AlertBanner } from '@/shared/ui/molecules/AlertBanner';
import { Skeleton } from '@/shared/ui/atoms/Skeleton';
import { JsonLd } from '@/shared/ui/commerce/atoms/JsonLd';
import { useRouteFocusAndTitle } from '@/shared/hooks/useRouteFocusAndTitle';
import { analytics } from '@/shared/analytics';
import { mapToMoney } from '@/shared/commerce/mappers';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { ApiError } from '@/shared/api';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { POLICY_ICONS, PRODUCT_POLICY_KEYS } from './productDetail.constants';
import { SECTION_TYPES, TemplateRenderer } from '@/shared/storefront-theme';
import { HERO_VARIANT } from '@/shared/ui/commerce/templates/StoreHomeLayout';

const DESCRIPTION_NAME = 'description';
const DESCRIPTION_META = 'meta[name=description]';

/** La ruta reutiliza el componente entre productos: la clave reinicia la cantidad y los avisos al cambiar. */
export const ProductDetailPage: React.FC = () => <ProductDetail key={useParams<{ slug: string }>().slug} />;

const ProductDetail: React.FC = () => {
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
    imageUrl?: string;
    variantName?: string;
    quantity: number;
    price: ReturnType<typeof mapToMoney>;
  } | null>(null);

  const variantSelectorRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isSubmittingRef = useRef<boolean>(false);

  const title = product
    ? `${product.seoTitle || product.name} | ${config?.businessName || t('storefront.header.title')}`
    : t('storefront.product.notFound');
  useRouteFocusAndTitle(title, headingRef);

  useEffect(() => {
    if (!product?.seoDescription) return;
    let descriptionMeta = document.querySelector<HTMLMetaElement>(DESCRIPTION_META);
    const createdMeta = descriptionMeta === null;
    if (!descriptionMeta) {
      descriptionMeta = document.createElement('meta');
      descriptionMeta.name = DESCRIPTION_NAME;
      document.head.append(descriptionMeta);
    }
    const previousDescription = descriptionMeta.content;
    descriptionMeta.content = product.seoDescription;
    return () => {
      if (createdMeta) descriptionMeta?.remove();
      else if (descriptionMeta) descriptionMeta.content = previousDescription;
    };
  }, [product?.seoDescription]);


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

  const maxStock = activeVariant ? activeVariant.stock : product?.stock ?? 99;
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
      const { status, code } = readErrorInfo(error);
      setAddError(status === 409 || code === CART_ERROR_CODES.outOfStock ? 'storefront.product.addErrorStock' : 'storefront.product.addError');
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

  if (isLoading) {
    return (
      <div className="space-y-10 animate-pulse" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-6 w-48 rounded-lg" />
        <div className={RESPONSIVE_GRID.detail}>
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <div className="flex flex-col gap-6">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24 rounded-lg" />
              <Skeleton className="h-10 w-3/4 rounded-xl" />
            </div>
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-48 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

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
  if (error || !product) {
    return (
      <div className="text-center py-16 space-y-6">
        <div className="w-20 h-20 bg-[var(--color-surface-subtle)] text-[var(--color-text-subtle)] rounded-full flex items-center justify-center mx-auto">
          <Icon name="ShoppingBag" size={40} />
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] focus:outline-none">
          {t('storefront.product.notFound')}
        </h1>
        <p className="text-[var(--color-text-muted)] max-w-md mx-auto">
          {t('storefront.product.notFoundDescription')}
        </p>
        <div className="flex justify-center gap-4">
          <Button variant="primary" onClick={() => goBack(storePath.home())} className="flex items-center gap-2">
            <Icon name="ArrowLeft" size={16} />
            <span>{t('storefront.product.backToHome')}</span>
          </Button>
        </div>
      </div>
    );
  }

  const galleryImages = product.images && product.images.length > 0
    ? product.images
    : [{ url: product.imageUrl || '', alt: product.name }];

  const totalCartItemsCount = cart?.lines?.reduce((acc, item) => acc + item.quantity, 0) || 0;

  // Bloque de compra compartido por la ficha clásica y por `templates.product`.
  const productInfo = (
    <div className={RESPONSIVE_GRID.detail}>
      {/* Gallery */}
      <div className="w-full">
        <ProductGallery images={galleryImages} />
      </div>

      {/* Info & Buy Box */}
      <div className="flex flex-col gap-6">
        <div>
          {product.category && (
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
              {product.category.name}
            </span>
          )}
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)] tracking-tight mt-1 focus:outline-none"
          >
            {product.name}
          </h1>
        </div>

        {/* Pricing */}
        <div className="bg-[var(--color-surface-subtle)] border rounded-2xl p-4 flex items-center justify-between">
          <PriceBlock
            price={currentPriceMoney}
            originalPrice={previousPriceMoney}
            showTaxes={true}
          />

          {/* Availability */}
          <div className="text-right">
            {isAvailable ? (
              <AvailabilityBadge status="in_stock" label={t('storefront.product.available')} />
            ) : (
              <AvailabilityBadge status="out_of_stock" />
            )}
          </div>
        </div>

        {/* Variants Selector */}
        {hasVariants && (
          <VariantSelector
            ref={variantSelectorRef}
            variants={product.variants || []}
            selectedVariantId={selectedVariantId}
            onSelect={handleSelectVariant}
            hasError={Boolean(variantError)}
            errorMessage={variantError || undefined}
          />
        )}

        {product.booking && (
          <div ref={primaryActionRef}>
            <BookingPanel productId={product.id} productSlug={product.slug} info={product.booking} conversationId={assistantConversationId} />
          </div>
        )}

        {/* Quantity & Add To Cart (los servicios con cita se reservan en el panel de arriba) */}
        <div className="space-y-4 pt-2">
          {!product.booking && (
          <>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--color-text)]">{t('storefront.product.quantity')}</span>
            <QuantityStepper
              quantity={quantity}
              onChange={setQuantity}
              min={1}
              max={maxStock}
              disabled={!isAvailable}
            />
          </div>

          {addError && (
            <AlertBanner variant="warning" title={t(addError)}>
              <Button size="sm" variant="ghost" onClick={() => setAddError(null)}>
                <Icon name="Check" size={14} />
                <span>{t('common.gotIt')}</span>
              </Button>
            </AlertBanner>
          )}

          <div ref={primaryActionRef}>
            <AddToCartButton
              status={isPreview ? 'disabled' : isAddingToCart ? 'loading' : !isAvailable ? 'disabled' : 'idle'}
              reason={
                isPreview
                  ? t('storefront.preview.purchaseDisabled')
                  : !isAvailable
                    ? t('storefront.product.outOfStock')
                    : undefined
              }
              onClick={handleAddToCart}
              className="w-full py-3 text-base shadow-sm"
            />
          </div>
          </>
          )}

          {/* Atajo al asesor: abre el mismo panel global con este producto como contexto. */}
          {config?.assistant.enabled !== false && (
            <Button
              variant="outline"
              size="lg"
              onClick={handleOpenAssistant}
              aria-haspopup="dialog"
              className="w-full flex items-center justify-center gap-2 border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[var(--color-primary-light)] py-3"
            >
              <Icon name="MessageSquare" size={20} />
              <span>{t('storefront.product.askAssistant')}</span>
            </Button>
          )}
        </div>

        {/* Políticas del negocio (solo si las configuró) */}
        {policyBadges.length > 0 && (
          <div className={`${RESPONSIVE_GRID.entity} pt-6 text-xs text-[var(--color-text-muted)]`}>
            {policyBadges.map(({ key, name, title, text }) => (
              <PolicyHighlight
                key={key}
                variant="inline"
                icon={<Icon name={name} size="md" />}
                title={title}
                text={text}
                link={{ to: policyPath(key), label: t('storefront.ui.viewPolicy') }}
              />
            ))}
          </div>
        )}

        {/* Legal Notice */}
        <LegalNotice />
      </div>
    </div>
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
    <ProductStickyBar price={currentPriceMoney} originalPrice={previousPriceMoney}>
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

      {/* Description & Specifications */}
      <div className="space-y-6 pt-10">
        <h2 className="text-xl font-bold text-[var(--color-text)]">{t('storefront.product.description')}</h2>
        {product.descriptionHtml ? (
          <div className="prose prose-blue max-w-none text-[var(--color-text)] bg-[var(--color-surface)] p-6 rounded-2xl border">
            <SafeHtml html={product.descriptionHtml} />
          </div>
        ) : (
          <p className="text-[var(--color-text-muted)] italic">{t('storefront.product.noDescription')}</p>
        )}

        {/* Specs Table if exists */}
        {product.specifications && product.specifications.length > 0 && (
          <div className="space-y-4 pt-4">
            <h3 className="text-lg font-bold text-[var(--color-text)]">{t('storefront.product.specifications')}</h3>
            <ProductSpecifications
              title={t('storefront.product.specifications')}
              rows={product.specifications}
            />
          </div>
        )}
      </div>

      <ExtensionSlot slot="product_end" />

      {/* Related Products Section */}
      {appearance.product.showRelated && relatedProducts.length > 0 && (
        <div className="space-y-6 pt-10">
          <h2 className="text-xl font-bold text-[var(--color-text)]">{t('storefront.product.relatedProducts')}</h2>
          <div className={RESPONSIVE_GRID.storeCatalog}>
            {relatedProducts.map((relProd) => (
              <ProductCard key={relProd.id} product={relProd} />
            ))}
          </div>
        </div>
      )}

      {stickyBar}

      {miniCart}

    </div>
  );
};
