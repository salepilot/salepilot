import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { Icon, ErrorState, MoneyText } from '@/shared/ui';
import { storePath, useBackNavigation } from '@/shared/navigation';
import { ApiError } from '@/shared/api';
import { CHECKOUT_ERROR_CODES, UNDO_REMOVE_WINDOW_MS } from '../hooks/store.constants';
import { classifyCartError, type CartErrorKind } from '../model/cartConflict';
import { useStartCheckout } from '../hooks/useCheckout';
import { useCartCoupon } from '../hooks/useCartCoupon';
import { CheckoutCouponBox } from '../components/checkout/CheckoutCouponBox';
import { CartSuggestions } from '../components/CartSuggestions';
import { CartPurchaseRules } from '../components/CartPurchaseRules';
import { ExtensionSlot } from '../components/ExtensionSlot';
import { evaluatePurchaseRules } from '../model/purchaseRules';
import React, { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart, useStoreConfig } from '@/shared/commerce/hooks';
import { CartLines, CartLineItem } from '@/shared/ui/commerce/organisms/CartLines';
import { CartSummary } from '@/shared/ui/commerce/organisms/CartSummary';
import { LegalNotice } from '@/shared/ui/commerce/organisms/LegalNotice';
import { AlertBanner } from '@/shared/ui/molecules/AlertBanner';
import { EmptyState } from '@/shared/ui/molecules/EmptyState';
import { Button } from '@/shared/ui/atoms/Button';
import { Skeleton } from '@/shared/ui/atoms/Skeleton';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { SECTION_TYPES, TemplateRenderer } from '@/shared/storefront-theme';
import { useStorefrontRenderContext } from '../hooks/useStorefrontRenderContext';
import { useStorePageTemplate } from '../hooks/useStorePageTemplate';
import { analytics } from '@/shared/analytics';
import { mapToMoney } from '@/shared/commerce/mappers';
import { useTranslation } from '@/shared/i18n';
import { useMediaQuery, useOnlineStatus } from '@/shared/hooks';
import { roundMoney } from '@/shared/commerce/money';
import type { CartCouponNotice } from '@/shared/commerce/types';
import { DESKTOP_NAV_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

const CartBody: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { goBack } = useBackNavigation();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const { data: config } = useStoreConfig();
  const {
    cart,
    cartId,
    isLoading,
    error: cartError,
    refetch,
    updateQuantity,
    removeItem,
    addToCart,
  } = useCart();

  const title = `${t('storefront.cart.title')} | ${config?.businessName || t('storefront.header.title')}`;
  useRouteFocusAndTitle(title, headingRef);

  // Undo deletion state
  const [removedUndoItem, setRemovedUndoItem] = useState<{
    line: CartLineItem;
    timerId: NodeJS.Timeout;
  } | null>(null);

  // 409 Conflict alerts state
  const [conflictNotice, setConflictNotice] = useState<{
    type: CartErrorKind | 'minimum';
    message: string;
    details?: string;
  } | null>(null);

  const isOnline = useOnlineStatus();
  const isDesktop = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);
  const startCheckout = useStartCheckout();
  const { applyCoupon, removeCoupon } = useCartCoupon(cartId);
  /** Por qué el servidor quitó el cupón tras el último cambio del carrito; se avisa una vez y se cierra al aplicar otro. */
  const [couponNotice, setCouponNotice] = useState<CartCouponNotice | null>(null);
  // El aviso también puede llegar en la lectura del carrito (un cambio del servidor, no de esta pantalla).
  const shownCouponNotice = couponNotice ?? cart?.couponNotice ?? null;
  const isProcessingCheckout = startCheckout.isPending;

  // Track view_cart analytics
  useEffect(() => {
    if (cart) {
      analytics.track(STORE_EVENTS.viewCart, {
        cart_id: cart.id,
        items_count: cart.lines?.length || 0,
        total_cop: cart.totalCop,
      });
    }
  }, [cart]);

  // Clean up undo timer on unmount
  useEffect(() => {
    return () => {
      if (removedUndoItem?.timerId) {
        clearTimeout(removedUndoItem.timerId);
      }
    };
  }, [removedUndoItem]);

  // El aviso depende de la causa: stock, precio, red o servidor; el texto de red solo para fallos de red.
  const noticeFor = (kind: CartErrorKind, message?: string) => {
    switch (kind) {
      case 'stock':
        return { type: kind, message: t('storefront.cart.errorStock'), details: t('storefront.cart.errorStockDesc') };
      case 'price':
        return { type: kind, message: t('storefront.cart.errorPrice'), details: t('storefront.cart.errorPriceDesc') };
      case 'network':
        return { type: kind, message: message ?? t('errors.generic'), details: t('errors.network') };
      case 'server':
        return { type: kind, message: message ?? t('errors.generic'), details: t('errors.server') };
      default:
        return { type: kind, message: message ?? t('errors.generic') };
    }
  };

  const handleQuantityChange = async (lineId: string, newQuantity: number) => {
    try {
      setConflictNotice(null);
      const updated = await updateQuantity({ itemId: lineId, quantity: newQuantity });
      setCouponNotice(updated.couponNotice ?? null);
    } catch (err: unknown) {
      setConflictNotice(noticeFor(classifyCartError(err)));
    }
  };

  /** Pausa el temporizador del aviso de deshacer mientras hay puntero o foco; al salir reinicia la ventana. */
  const handleUndoPause = (paused: boolean) => {
    if (!removedUndoItem) return;
    clearTimeout(removedUndoItem.timerId);
    if (paused) return;
    const timerId = setTimeout(() => setRemovedUndoItem(null), UNDO_REMOVE_WINDOW_MS);
    setRemovedUndoItem({ ...removedUndoItem, timerId });
  };

  const handleRemoveItem = async (lineId: string, productId?: string) => {
    if (!cart?.lines) return;
    const targetLine = cart.lines.find((l) => l.id === lineId);
    if (!targetLine) return;

    try {
      setConflictNotice(null);
      const updated = await removeItem({ itemId: lineId, productId });
      setCouponNotice(updated.couponNotice ?? null);

      // Clear old timer if any
      if (removedUndoItem?.timerId) {
        clearTimeout(removedUndoItem.timerId);
      }

      // Ventana para deshacer (PROPUESTA ajustable en store.constants)
      const timer = setTimeout(() => {
        setRemovedUndoItem(null);
      }, UNDO_REMOVE_WINDOW_MS);

      setRemovedUndoItem({
        line: {
          id: targetLine.id,
          productId: targetLine.productId,
          productName: targetLine.productName || targetLine.productId,
          productSlug: targetLine.productSlug,
          imageUrl: targetLine.imageUrl,
          variantId: targetLine.variantId,
          variantName: targetLine.variantName,
          quantity: targetLine.quantity,
          unitPriceCop: targetLine.unitPriceCop,
          totalPriceCop: targetLine.totalPriceCop,
          stock: targetLine.stock,
        },
        timerId: timer,
      });
    } catch (err: unknown) {
      setConflictNotice(noticeFor(classifyCartError(err), t('storefront.cart.removeError')));
    }
  };

  const handleUndoRemove = async () => {
    if (!removedUndoItem) return;
    const { line } = removedUndoItem;
    clearTimeout(removedUndoItem.timerId);
    setRemovedUndoItem(null);

    try {
      await addToCart({
        productId: line.productId,
        variantId: line.variantId || undefined,
        quantity: line.quantity,
      });
    } catch (err: unknown) {
      setConflictNotice(noticeFor(classifyCartError(err), t('storefront.cart.undoError')));
    }
  };

  // Las reglas las define el propietario y las aplica el servidor; aquí solo se explican y se evita un intento inútil.
  // Las reglas miran el subtotal con impuestos antes del cupón: un descuento no quita el envío gratis ni el pedido mínimo.
  const discountCop = cart?.discountCop ?? 0;
  const grossCop = roundMoney((cart?.totalCop ?? 0) + discountCop);
  const rulesStatus = evaluatePurchaseRules(grossCop, config?.purchaseRules);
  // Sin conexión no se inicia el pago: se dice por qué (R10-TI-04).
  const blockedReason = rulesStatus.belowMinimum
    ? t('storefront.cart.minimumBlocked')
    : !isOnline
      ? t('storefront.checkout.offlineNotice')
      : undefined;

  const handleGoToCheckout = async () => {
    if (!cartId || !cart?.lines?.length || rulesStatus.belowMinimum || !isOnline) return;
    setConflictNotice(null);
    try {
      const checkout = await startCheckout.mutateAsync(cartId);
      navigate(storePath.checkout(checkout.id));
    } catch (error) {
      const belowMinimum = error instanceof ApiError && error.code === CHECKOUT_ERROR_CODES.minimumOrderNotMet;
      setConflictNotice(
        belowMinimum
          ? { type: 'minimum', message: t('storefront.cart.minimumTitle'), details: t('storefront.cart.minimumBlocked') }
          : { type: classifyCartError(error), message: t('storefront.checkout.initError'), details: t('storefront.checkout.initErrorDesc') },
      );
    }
  };

  // 1. Loading Skeleton
  if (isLoading) {
    return (
      <div className="space-y-8 animate-pulse" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-9 w-64 rounded-xl" />
        <div className={RESPONSIVE_GRID.split}>
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </div>
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (cartError) {
    return (
      <div className="py-8 space-y-4">
        <h1 ref={headingRef} tabIndex={-1} className="sr-only focus:outline-none">{t('storefront.cart.title')}</h1>
        <ErrorState title={t('storefront.cart.loadError')} error={cartError} onRetry={() => void refetch()} />
      </div>
    );
  }

  const lines = cart?.lines || [];
  // Con cupón el subtotal se muestra con impuestos para que subtotal − descuento = total.
  const subtotalMoney = mapToMoney(discountCop > 0 ? grossCop : cart?.subtotalCop || 0);
  const totalMoney = mapToMoney(cart?.totalCop || 0);

  const handleApplyCoupon = async (code: string) => {
    await applyCoupon.mutateAsync(code);
    setCouponNotice(null);
  };
  const handleRemoveCoupon = async () => {
    await removeCoupon.mutateAsync();
  };
  const couponBox = (
    <CheckoutCouponBox appliedCode={cart?.couponCode ?? null} onApply={handleApplyCoupon} onRemove={handleRemoveCoupon} />
  );
  const couponNoticeText =
    shownCouponNotice === 'minimum_not_met'
      ? t('storefront.cart.coupon.noticeMinimumNotMet')
      : shownCouponNotice === 'no_longer_valid'
        ? t('storefront.cart.coupon.noticeNoLongerValid')
        : null;
  const summaryProps = {
    subtotal: subtotalMoney,
    total: totalMoney,
    taxIncluded: config?.taxIncluded === true,
    onCheckout: handleGoToCheckout,
    isProcessing: isProcessingCheckout,
    checkoutBlockedReason: blockedReason,
    discountCop,
    couponCode: cart?.couponCode ?? null,
    couponSlot: couponBox,
    couponNotice: couponNoticeText,
    ...(rulesStatus.hasFreeShipping ? { shippingText: t('storefront.cart.freeShippingTag') } : {}),
  };

  // 2. Empty Cart State (only when empty and no active undo banner)
  if (lines.length === 0 && !removedUndoItem) {
    return (
      <div className="py-8">
        <EmptyState
          headingLevel="h1"
          headingRef={headingRef}
          icon={<Icon name="ShoppingCart" size={24} />}
          title={t('storefront.cart.empty')}
          description={t('storefront.cart.emptyDescription')}
          actionLabel={t('storefront.home.exploreButton')}
          actionIcon={<Icon name="Store" size={14} />}
          onAction={() => navigate(storePath.home())}
        />
        <CartSuggestions />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-24 lg:pb-0">
      {/* Header & Back Button */}
      <div className="flex flex-col justify-between gap-4 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)] tracking-tight focus:outline-none"
          >
            {t('storefront.cart.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">
            {t(lines.reduce((a, b) => a + b.quantity, 0) === 1 ? 'storefront.cart.items_hint_one' : 'storefront.cart.items_hint_other', { count: lines.reduce((a, b) => a + b.quantity, 0) })}
          </p>
        </div>

        <Button
          variant="ghost"
          onClick={() => goBack(storePath.home())}
          className="flex items-center gap-2 text-[var(--color-text-muted)] hover:text-[var(--color-primary)] w-fit"
        >
          <Icon name="ArrowLeft" size={16} />
          <span>{t('storefront.cart.keepShopping')}</span>
        </Button>
      </div>

      {!isOnline && <AlertBanner variant="warning" title={t('storefront.checkout.offlineNotice')} />}

      {/* Conflict / Alert Banners */}
      {conflictNotice && (
        <AlertBanner
          variant="warning"
          title={conflictNotice.message}
          description={conflictNotice.details}
        >
          <Button size="sm" variant="outline" onClick={() => refetch()} className="flex items-center gap-1.5 text-xs">
            <Icon size="xs" name="RefreshCw" />
            <span>{t('storefront.cart.refresh')}</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConflictNotice(null)} className="text-xs text-[var(--color-warning-text)]">
            <Icon name="Check" size={14} />
            <span>{t('common.gotIt')}</span>
          </Button>
        </AlertBanner>
      )}

      {/* Main Grid: Cart Items (Left) & Summary (Right) */}
      <div className={`${RESPONSIVE_GRID.split} items-start`}>
        {/* Lines Section */}
        <div className="lg:col-span-2 space-y-6">
          <CartLines
            lines={lines.map((line) => ({
              id: line.id,
              productId: line.productId,
              productName: line.productName || line.productId,
              productSlug: line.productSlug,
              imageUrl: line.imageUrl,
              variantId: line.variantId,
              variantName: line.variantName,
              quantity: line.quantity,
              unitPriceCop: line.unitPriceCop,
              totalPriceCop: line.totalPriceCop,
              stock: line.stock,
            }))}
            onQuantityChange={handleQuantityChange}
            onRemove={handleRemoveItem}
            onUndoPause={handleUndoPause}
            removedItemUndo={
              removedUndoItem
                ? {
                    line: removedUndoItem.line,
                    onUndo: handleUndoRemove,
                  }
                : null
            }
          />

          <CartPurchaseRules status={rulesStatus} />

          {!isDesktop && <CartSummary {...summaryProps} variant="inline" />}

          <LegalNotice />
        </div>

        {/* Desktop Side Summary Column: en móvil el resumen va en el flujo y la barra fija lleva el pago */}
        {isDesktop && <CartSummary {...summaryProps} />}
      </div>

      <ExtensionSlot slot="cart_end" />

      {/* Mobile Sticky Bottom Bar for Checkout */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-[var(--color-surface)] border-t p-4 shadow-2xl lg:hidden flex items-center justify-between gap-4 min-w-0">
        <div className="flex flex-col">
          <span className="text-xs text-[var(--color-text-muted)] font-medium">{t(lines.length === 1 ? 'storefront.cart.total_count_one' : 'storefront.cart.total_count_other', { count: lines.length })}</span>
          <MoneyText amount={totalMoney.amount} mode="exact" size="lg" className="font-extrabold text-[var(--color-primary)] tracking-tight" />
        </div>

        <Button
          variant="primary"
          size="lg"
          onClick={handleGoToCheckout}
          disabled={isProcessingCheckout || lines.length === 0 || rulesStatus.belowMinimum || !isOnline}
          aria-busy={isProcessingCheckout}
          {...(blockedReason ? { title: blockedReason } : {})}
          className="flex-1 max-w-[220px] py-3.5 font-bold flex items-center justify-center gap-2 shadow-md"
        >
          <span>{t('storefront.cart.checkout')}</span>
          <Icon name="ArrowRight" size={20} />
        </Button>
      </div>
    </div>
  );
};

/**
 * Con `templates.cart` el documento coloca el carrito (sección del sistema, sin secciones extra); sin plantilla
 * o con documento inválido se pinta exactamente el carrito de siempre.
 */
export const CartPage: React.FC = () => {
  const template = useStorePageTemplate('cart');
  const renderBase = useStorefrontRenderContext();
  const { t } = useTranslation();
  if (!template) return <CartBody />;
  return (
    <div className="space-y-10">
      <TemplateRenderer
        document={template}
        data={{ products: [], categories: renderBase.categories }}
        context={{ ...renderBase.context, cartPage: { content: <CartBody /> } }}
        primarySectionType={SECTION_TYPES.cartContents}
        fallbackHeading={t('storefront.cart.title')}
      />
    </div>
  );
};
