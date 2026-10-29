import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { firstParagraph } from '@/shared/commerce/policies';
import { STORE_SEARCH_PARAMS } from '../hooks/store.constants';
import { buildProductJsonLd } from '../hooks/schemaOrg.constants';
import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ShoppingBag, ArrowLeft, MessageSquare, Truck, ShieldCheck, RotateCcw } from 'lucide-react';
import { useProduct, useProducts, useCart, useStoreConfig } from '@/shared/commerce/hooks';
import { ProductGallery } from '@/shared/ui/commerce/organisms/ProductGallery';
import { PriceBlock } from '@/shared/ui/commerce/molecules/PriceBlock';
import { VariantSelector } from '@/shared/ui/commerce/molecules/VariantSelector';
import { QuantityStepper } from '@/shared/ui/commerce/molecules/QuantityStepper';
import { AddToCartButton } from '@/shared/ui/commerce/molecules/AddToCartButton';
import { Breadcrumbs } from '@/shared/ui/commerce/molecules/Breadcrumbs';
import { LegalNotice } from '@/shared/ui/commerce/organisms/LegalNotice';
import { ProductCard } from '@/shared/ui/commerce/organisms/ProductCard';
import { AssistantPanel } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { MiniCartDrawer } from '../components/MiniCartDrawer';
import { SafeHtml } from '@/shared/ui/atoms/SafeHtml';
import { Button } from '@/shared/ui/atoms/Button';
import { Skeleton } from '@/shared/ui/atoms/Skeleton';
import { JsonLd } from '@/shared/ui/commerce/atoms/JsonLd';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { analytics } from '@/shared/analytics';
import { mapToMoney } from '@/shared/commerce/mappers';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';

const DESCRIPTION_NAME = 'description';
const DESCRIPTION_META = 'meta[name=description]';

export const ProductDetailPage: React.FC = () => {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: product, isLoading, error, refetch } = useProduct(slug || '');
  const { data: config } = useStoreConfig();
  const { cart, addToCart, isAddingToCart } = useCart();

  const selectedVariantIdFromUrl = searchParams.get(STORE_SEARCH_PARAMS.variant) || undefined;
  // Con una sola variante (producto simple) no hay nada que elegir: se usa esa.
  const soleVariantId = product?.variants?.length === 1 ? product.variants[0]?.id : undefined;
  // La variante elegida vive en la URL: es la única fuente de verdad.
  const selectedVariantId = selectedVariantIdFromUrl ?? soleVariantId;
  const [quantity, setQuantity] = useState<number>(1);
  const [variantError, setVariantError] = useState<string | null>(null);

  const [isMiniCartOpen, setIsMiniCartOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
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

  // Availability logic: if active variant is chosen, use its stock. Otherwise use overall product availability.
  const isAvailable = hasVariants
    ? activeVariant
      ? activeVariant.stock > 0
      : Boolean(product?.isAvailable)
    : Boolean(product?.isAvailable);

  const handleSelectVariant = (vId: string) => {
    setVariantError(null);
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
    } catch {
      // Error is captured by TanStack mutation state
    } finally {
      isSubmittingRef.current = false;
    }
  };

  // 1. Loading State
  const policyBadges = config
    ? [
        { Icon: Truck, text: firstParagraph(config.policies.shipping) },
        { Icon: RotateCcw, text: firstParagraph(config.policies.returns) },
        { Icon: ShieldCheck, text: firstParagraph(config.policies.warranty) },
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
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-10 animate-pulse" aria-busy="true">
        <Skeleton className="h-6 w-48 rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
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
      <div className="max-w-3xl mx-auto py-10 px-4">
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
      <div className="max-w-3xl mx-auto text-center py-16 px-4 space-y-6">
        <div className="w-20 h-20 bg-[var(--color-surface-subtle)] text-[var(--color-text-subtle)] rounded-full flex items-center justify-center mx-auto">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] focus:outline-none">
          {t('storefront.product.notFound')}
        </h1>
        <p className="text-[var(--color-text-muted)] max-w-md mx-auto">
          {t('storefront.product.notFoundDescription')}
        </p>
        <div className="flex justify-center gap-4">
          <Button variant="primary" onClick={() => navigate('/')} className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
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

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-10">
      {productLd && <JsonLd data={productLd} />}
      {/* Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: t('storefront.product.backToHome'), href: '/' },
          ...(product.category ? [{ label: product.category.name, href: `/c/${product.category.slug}` }] : []),
          { label: product.name },
        ]}
      />

      {/* Main Grid: Gallery (Left) & Purchase Info (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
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
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--color-success-bg)] text-[var(--color-success-text)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--color-success)] animate-pulse" />
                  {t('storefront.product.available')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]">
                  {t('storefront.product.outOfStock')}
                </span>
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

          {/* Quantity & Add To Cart */}
          <div className="space-y-4 pt-2">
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

            <AddToCartButton
              status={isAddingToCart ? 'loading' : !isAvailable ? 'disabled' : 'idle'}
              reason={!isAvailable ? t('storefront.product.outOfStock') : undefined}
              onClick={handleAddToCart}
              className="w-full py-3 text-base shadow-sm"
            />

            {/* Assistant Shortcut Button */}
            <Button
              variant="outline"
              size="lg"
              onClick={() => setIsAssistantOpen(true)}
              className="w-full flex items-center justify-center gap-2 border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[var(--color-primary-light)] py-3"
            >
              <MessageSquare className="w-5 h-5" />
              <span>{t('storefront.product.askAssistant')}</span>
            </Button>
          </div>

          {/* Políticas del negocio (solo si las configuró) */}
          {policyBadges.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[var(--color-border)] pt-6 text-xs text-[var(--color-text-muted)]">
              {policyBadges.map(({ Icon, text }, index) => (
                <div key={index} className="flex items-center gap-2.5 p-2 bg-[var(--color-surface-subtle)] rounded-xl">
                  <Icon aria-hidden="true" className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
                  <span>{text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Legal Notice */}
          <LegalNotice />
        </div>
      </div>

      {/* Description & Specifications */}
      <div className="border-t pt-10 space-y-6">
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
            <div className="border border-[var(--color-border)] rounded-2xl overflow-hidden bg-[var(--color-surface)]">
              <table className="w-full text-sm text-left">
                <tbody>
                  {product.specifications.map((spec, idx) => (
                    <tr key={spec.name || idx} className={`${idx % 2 === 0 ? 'bg-[var(--color-surface-subtle)]' : 'bg-[var(--color-surface)]'} border-b border-[var(--color-border)] last:border-b-0`}>
                      <td className="px-6 py-3.5 font-semibold text-[var(--color-text)] w-1/3 border-r border-[var(--color-border)]">{spec.name}</td>
                      <td className="px-6 py-3.5 text-[var(--color-text)]">{spec.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Related Products Section */}
      {relatedProducts.length > 0 && (
        <div className="border-t pt-10 space-y-6">
          <h2 className="text-xl font-bold text-[var(--color-text)]">{t('storefront.product.relatedProducts')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {relatedProducts.map((relProd) => (
              <ProductCard key={relProd.id} product={relProd} />
            ))}
          </div>
        </div>
      )}

      {/* Mini Cart Drawer */}
      <MiniCartDrawer
        isOpen={isMiniCartOpen}
        onClose={() => setIsMiniCartOpen(false)}
        addedItem={lastAddedItem}
        cartTotal={cart ? mapToMoney(cart.totalCop) : undefined}
        totalItemsCount={totalCartItemsCount}
      />

      {/* Assistant Drawer with context */}
      <AssistantPanel
        isOpen={isAssistantOpen}
        onClose={() => setIsAssistantOpen(false)}
      />
    </div>
  );
};
