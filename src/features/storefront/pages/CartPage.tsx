import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { storePath } from '@/shared/navigation';
import { CART_ERROR_CODES } from '../hooks/store.constants';
import { readErrorInfo } from '../hooks/errorInfo';
import React, { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingCart, ArrowLeft, AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react';
import { useCart, useStoreConfig } from '@/shared/commerce/hooks';
import { CartLines, CartLineItem } from '@/shared/ui/commerce/organisms/CartLines';
import { CartSummary } from '@/shared/ui/commerce/organisms/CartSummary';
import { LegalNotice } from '@/shared/ui/commerce/organisms/LegalNotice';
import { Button } from '@/shared/ui/atoms/Button';
import { Skeleton } from '@/shared/ui/atoms/Skeleton';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { analytics } from '@/shared/analytics';
import { mapToMoney } from '@/shared/commerce/mappers';
import { apiClient } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';

export const CartPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const { data: config } = useStoreConfig();
  const {
    cart,
    cartId,
    isLoading,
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
    type: 'out_of_stock' | 'price_changed' | 'expired';
    message: string;
    details?: string;
  } | null>(null);

  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);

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

  const handleQuantityChange = async (lineId: string, newQuantity: number) => {
    try {
      setConflictNotice(null);
      await updateQuantity({ itemId: lineId, quantity: newQuantity });
    } catch (err: unknown) {
      const { status, code } = readErrorInfo(err);
      const isOutOfStock = status === 409 || code === CART_ERROR_CODES.outOfStock;
      const isPriceChanged = code === CART_ERROR_CODES.priceChanged;

      if (isOutOfStock) {
        setConflictNotice({
          type: 'out_of_stock',
          message: t('storefront.cart.errorStock'),
          details: t('storefront.cart.errorStockDesc'),
        });
      } else if (isPriceChanged) {
        setConflictNotice({
          type: 'price_changed',
          message: t('storefront.cart.errorPrice'),
          details: t('storefront.cart.errorPriceDesc'),
        });
      } else {
        setConflictNotice({
          type: 'out_of_stock',
          message: t('errors.generic'),
          details: t('errors.network'),
        });
      }
    }
  };

  const handleRemoveItem = async (lineId: string, productId?: string) => {
    if (!cart?.lines) return;
    const targetLine = cart.lines.find((l) => l.id === lineId);
    if (!targetLine) return;

    try {
      setConflictNotice(null);
      await removeItem({ itemId: lineId, productId });

      // Clear old timer if any
      if (removedUndoItem?.timerId) {
        clearTimeout(removedUndoItem.timerId);
      }

      // Set 5-second undo option
      const timer = setTimeout(() => {
        setRemovedUndoItem(null);
      }, 5000);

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
    } catch {
      // Handled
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
    } catch {
      // Handled
    }
  };

  const handleGoToCheckout = async () => {
    if (!cartId || !cart?.lines?.length) return;
    setIsProcessingCheckout(true);
    try {
      const { data, error: chkErr } = await apiClient.POST('/store/checkouts', {
        body: { cartId },
      });

      if (chkErr || !data) {
        setConflictNotice({
          type: 'out_of_stock',
          message: t('storefront.checkout.initError'),
          details: t('storefront.checkout.initErrorDesc'),
        });
        setIsProcessingCheckout(false);
        return;
      }

      navigate(storePath.checkout(data.id));
    } catch {
      setIsProcessingCheckout(false);
    }
  };

  // 1. Loading Skeleton
  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 animate-pulse" aria-busy="true" aria-label={t('common.loading')}>
        <Skeleton className="h-9 w-64 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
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

  const lines = cart?.lines || [];
  const subtotalMoney = mapToMoney(cart?.subtotalCop || 0);
  const totalMoney = mapToMoney(cart?.totalCop || 0);

  // 2. Empty Cart State (only when empty and no active undo banner)
  if (lines.length === 0 && !removedUndoItem) {
    return (
      <div className="max-w-3xl mx-auto text-center py-16 px-4 space-y-6">
        <div className="w-24 h-24 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-full flex items-center justify-center mx-auto border-2 border-[var(--color-primary)]">
          <ShoppingCart className="w-12 h-12" />
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-extrabold text-[var(--color-text)] focus:outline-none">
          {t('storefront.cart.empty')}
        </h1>
        <p className="text-[var(--color-text-muted)] max-w-md mx-auto text-base">
          {t('storefront.cart.emptyDescription')}
        </p>
        <div className="pt-2">
          <Button
            variant="primary"
            size="lg"
            onClick={() => navigate(storePath.home())}
            className="flex items-center gap-2 mx-auto py-3.5 px-8 font-bold text-base"
          >
            <ArrowLeft className="w-5 h-5" />
            <span>{t('storefront.home.exploreButton')}</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 pb-28 sm:pb-8">
      {/* Header & Back Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-6">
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
          onClick={() => navigate(storePath.home())}
          className="flex items-center gap-2 text-[var(--color-text-muted)] hover:text-[var(--color-primary)] w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('storefront.cart.keepShopping')}</span>
        </Button>
      </div>

      {/* Conflict / Alert Banners */}
      {conflictNotice && (
        <div
          role="alert"
          className="bg-[var(--color-warning-bg)] border-l-4 border-[var(--color-warning)] p-4 rounded-xl text-[var(--color-warning-text)] space-y-2 animate-slide-down"
        >
          <div className="flex items-center gap-2 font-bold text-base">
            <AlertTriangle className="w-5 h-5 text-[var(--color-warning-text)] shrink-0" />
            <span>{conflictNotice.message}</span>
          </div>
          {conflictNotice.details && <p className="text-xs text-[var(--color-warning-text)]">{conflictNotice.details}</p>}
          <div className="flex gap-3 pt-1">
            <Button size="sm" variant="outline" onClick={() => refetch()} className="flex items-center gap-1.5 text-xs">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('storefront.cart.refresh')}</span>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setConflictNotice(null)} className="text-xs text-[var(--color-warning-text)]">
              {t('common.gotIt')}
            </Button>
          </div>
        </div>
      )}

      {/* Main Grid: Cart Items (Left) & Summary (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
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
            removedItemUndo={
              removedUndoItem
                ? {
                    line: removedUndoItem.line,
                    onUndo: handleUndoRemove,
                  }
                : null
            }
          />

          <LegalNotice />
        </div>

        {/* Desktop Side Summary Column */}
        <div className="hidden lg:block">
          <CartSummary
            subtotal={subtotalMoney}
            total={totalMoney}
            taxIncluded={true}
            onCheckout={handleGoToCheckout}
            isProcessing={isProcessingCheckout}
          />
        </div>
      </div>

      {/* Mobile Sticky Bottom Bar for Checkout */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-[var(--color-surface)] border-t p-4 shadow-2xl lg:hidden flex items-center justify-between gap-4">
        <div className="flex flex-col">
          <span className="text-xs text-[var(--color-text-muted)] font-medium">{t(lines.length === 1 ? 'storefront.cart.total_count_one' : 'storefront.cart.total_count_other', { count: lines.length })}</span>
          <span className="text-xl font-extrabold text-[var(--color-primary)] tracking-tight">
            {totalMoney.formatted}
          </span>
        </div>

        <Button
          variant="primary"
          size="lg"
          onClick={handleGoToCheckout}
          disabled={isProcessingCheckout || lines.length === 0}
          aria-busy={isProcessingCheckout}
          className="flex-1 max-w-[220px] py-3.5 font-bold flex items-center justify-center gap-2 shadow-md"
        >
          <span>{t('storefront.cart.checkout')}</span>
          <ArrowRight className="w-5 h-5" />
        </Button>
      </div>
    </div>
  );
};
