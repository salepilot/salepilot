import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { storePath } from '@/shared/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { Button, EmptyState, ErrorState, Icon, MoneyText, TextLink } from '@/shared/ui';
import { useCart, useStoreConfig } from '@/shared/commerce';
import { ApiError } from '@/shared/api';
import { safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import { useCheckout } from '../hooks/useCheckout';
import { municipalitiesOf } from '../hooks/colombia';
import { CheckoutConsentFields } from '../components/checkout/CheckoutConsentFields';
import { CheckoutContactAddressFields } from '../components/checkout/CheckoutContactAddressFields';
import { CheckoutSellerInfo } from '../components/checkout/CheckoutSellerInfo';
import { CheckoutErrorSummary } from '../components/checkout/CheckoutErrorSummary';
import { CheckoutSkeleton } from '../components/checkout/CheckoutSkeleton';
import { createCheckoutSchema, FIELD_ORDER, type CheckoutFormValues } from '../model/checkoutForm';
import { checkoutErrorKey, isCartConflict } from '../hooks/checkoutErrors';
import { CHECKOUT_FIELD_NAMES } from '../hooks/checkout.constants';
import { clearIdempotencyKey, useIdempotencyKey } from '../hooks/useIdempotencyKey';
import { CheckoutSummary } from '@/shared/ui/commerce/organisms/CheckoutSummary';
import { OptionCardGroup, type OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import { DESKTOP_NAV_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useMediaQuery, useOnlineStatus } from '@/shared/hooks';

const MOBILE_SUMMARY_PREFIX = 'checkout-mobile';
const DESKTOP_SUMMARY_PREFIX = 'checkout-desktop';


export const CheckoutPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: checkoutId = '' } = useParams<{ id: string }>();

  const { cart, isLoading: isCartLoading, error: cartError, refetch: refetchCart } = useCart();
  const { data: config, refetch: refetchConfig } = useStoreConfig();
  const {
    deliveryOptions = [],
    isLoadingDelivery,
    deliveryError,
    refetchDelivery,
    paymentMethods = [],
    isLoadingPayment,
    paymentError,
    refetchPayment,
    updateCheckout,
    selectDelivery,
    completeCheckout,
  } = useCheckout(checkoutId);
  const idempotencyKey = useIdempotencyKey(checkoutId);

  const [serverTotal, setServerTotal] = useState<{ deliveryOptionId: string; totalCop: number } | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);
  /** Envío cuyo total no se pudo confirmar; se limpia al lograrlo. */
  const [failedDeliveryId, setFailedDeliveryId] = useState<string | null>(null);
  /** Tras completar, la persona sale a la pasarela o al pedido: el botón no se reactiva para no duplicar el envío. */
  const [isLeaving, setIsLeaving] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const lastSummaryFocusSubmitRef = useRef(0);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  useRouteFocusAndTitle(`${t('storefront.checkout.title')} | ${config?.businessName || t('storefront.header.title')}`, h1Ref);
  const isDesktop = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);

  const schema = useMemo(() => createCheckoutSchema(t), [t]);
  const {
    register,
    handleSubmit,
    control,
    setFocus,
    setValue,
    formState: { errors, submitCount },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(schema),
    // Valida al salir de cada campo: un correo o teléfono mal escrito se descubre al instante, no al final (R10-TI-08).
    mode: 'onTouched',
    defaultValues: { acceptTerms: false, acceptDataProcessing: false },
  });

  const selectedDeliveryId = useWatch({ control, name: 'deliveryOptionId' });
  const selectedDepartment = useWatch({ control, name: 'department' }) ?? '';
  const municipalities = municipalitiesOf(selectedDepartment);
  const selectedDelivery = deliveryOptions.find((option) => option.id === selectedDeliveryId);
  // Solo se muestra el total del servidor si corresponde al envío que está elegido ahora.
  const serverTotalForSelectedDelivery =
    serverTotal !== null && serverTotal.deliveryOptionId === (selectedDelivery?.id ?? null) ? serverTotal.totalCop : null;
  // Mismo criterio que CheckoutSummary: antes de elegir envío se muestra el total del carrito.
  const summaryTotalCop = serverTotalForSelectedDelivery ?? (selectedDelivery ? null : cart?.totalCop ?? null);

  // El total lo calcula el servidor: al elegir el envío se pide el total vigente.
  const { mutate: syncDelivery } = selectDelivery;
  const requestTotal = useCallback(
    (deliveryOptionId: string) => {
      syncDelivery(deliveryOptionId, {
        onSuccess: (draft) => {
          setServerTotal(draft ? { deliveryOptionId, totalCop: draft.totalCop } : null);
          setFailedDeliveryId(draft ? null : deliveryOptionId);
        },
        onError: () => {
          setServerTotal(null);
          setFailedDeliveryId(deliveryOptionId);
        },
      });
    },
    [syncDelivery],
  );
  useEffect(() => {
    if (selectedDeliveryId) requestTotal(selectedDeliveryId);
  }, [selectedDeliveryId, requestTotal]);

  // Nunca se pide el pedido sin haber visto el total que confirmó el servidor (R10-TI-03).
  const totalSyncFailed = selectedDelivery !== undefined && failedDeliveryId === selectedDelivery.id && !selectDelivery.isPending;
  const isTotalUnconfirmed = selectedDelivery !== undefined && serverTotalForSelectedDelivery === null;
  const isOnline = useOnlineStatus();
  const isPlaceOrderBlocked = isTotalUnconfirmed || !isOnline;

  const errorFields = FIELD_ORDER.filter(({ name }) => errors[name]);
  // Solo se lleva el foco al resumen en un nuevo intento de envío. Al corregir un campo la lista
  // de errores cambia, pero el foco debe quedarse en el campo que la persona está editando.
  useEffect(() => {
    if (submitCount === 0 || submitCount === lastSummaryFocusSubmitRef.current) return;
    lastSummaryFocusSubmitRef.current = submitCount;
    errorSummaryRef.current?.focus();
  }, [submitCount]);

  // Foco al título tras cargar, pero sin quitárselo a quien ya está en un campo o en el resumen de errores.
  useEffect(() => {
    if (isCartLoading) return;
    const active = document.activeElement;
    if (!active || active === document.body) h1Ref.current?.focus({ preventScroll: true });
  }, [isCartLoading]);

  const onSubmit = async (values: CheckoutFormValues) => {
    if (isPlaceOrderBlocked) return;
    setSubmitError(null);
    try {
      await updateCheckout.mutateAsync({
        contact: { fullName: values.fullName, email: values.email, phone: values.phone },
        shippingAddress: { addressLine: values.addressLine, city: values.city, department: values.department },
        deliveryOptionId: values.deliveryOptionId,
        paymentMethodKind: values.paymentMethodKind,
        acceptTerms: values.acceptTerms,
        acceptDataProcessing: values.acceptDataProcessing,
        ...(config?.policiesVersion ? { policiesVersion: config.policiesVersion } : {}),
      });
      const result = await completeCheckout.mutateAsync({ idempotencyKey });
      if (!result) return;
      clearIdempotencyKey(checkoutId);
      setIsLeaving(true);
      const gatewayUrl = safeExternalUrl(result.paymentUrl);
      if (gatewayUrl) {
        window.location.assign(gatewayUrl);
        return;
      }
      navigate(storePath.order(result.order.id));
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === 'policies_changed') {
        // Reaceptación: las políticas cambiaron mientras la persona compraba.
        setValue('acceptTerms', false);
        setValue('acceptDataProcessing', false);
        void refetchConfig();
      }
      if (error instanceof ApiError && error.code === 'coupon_invalid') {
        // El cupón dejó de servir: el servidor lo quitó del carrito; se relee y el total vuelve a confirmarse.
        void refetchCart();
        if (selectedDelivery) {
          setServerTotal(null);
          requestTotal(selectedDelivery.id);
        }
      }
      setSubmitError(error);
    }
  };

  // Una sola opción real de envío o de pago no exige un clic: se selecciona sola (no hay alternativa que perjudicar).
  useEffect(() => {
    const only = deliveryOptions.length === 1 ? deliveryOptions[0] : undefined;
    if (only && !selectedDeliveryId) setValue('deliveryOptionId', only.id);
  }, [deliveryOptions, selectedDeliveryId, setValue]);
  const selectedPaymentKind = useWatch({ control, name: 'paymentMethodKind' });
  useEffect(() => {
    const only = paymentMethods.length === 1 ? paymentMethods[0] : undefined;
    if (only && !selectedPaymentKind) setValue('paymentMethodKind', only.kind);
  }, [paymentMethods, selectedPaymentKind, setValue]);

  const deliveryCards: OptionCard[] = deliveryOptions.map((option) => ({
    id: option.id,
    value: option.id,
    title: option.name,
    description: t('storefront.checkout.deliveryEta', { eta: option.estimatedDays }),
    trailing: option.costCop === 0 ? t('storefront.checkout.shippingFree') : formatCurrencyCOP(option.costCop),
  }));
  const paymentCards: OptionCard[] = paymentMethods.map((method) => ({
    id: method.id,
    value: method.kind,
    title: method.name,
    description: method.instructions ?? undefined,
  }));

  const termsUrl = safeExternalUrl(config?.termsUrl);
  const privacyUrl = safeExternalUrl(config?.privacyUrl);
  const hasTermsPage = Boolean(config?.policies.terms?.trim());
  const hasPrivacyPage = Boolean(config?.policies.privacy?.trim());

  const heading = (
    <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] mb-6 outline-none">
      {t('storefront.checkout.title')}
    </h1>
  );

  if (isCartLoading || !checkoutId) {
    return (
      <CheckoutLayout>
        {heading}
        <CheckoutSkeleton />
      </CheckoutLayout>
    );
  }

  if (cartError) {
    return (
      <CheckoutLayout>
        {heading}
        <ErrorState title={t('storefront.checkout.loadError')} error={cartError} onRetry={() => void refetchCart()} />
      </CheckoutLayout>
    );
  }

  if (!cart || cart.lines.length === 0) {
    return (
      <CheckoutLayout>
        {heading}
        <EmptyState
          title={t('storefront.checkout.cartEmpty')}
          description={t('storefront.checkout.cartEmptyDesc')}
          actionLabel={t('storefront.checkout.backToStore')}
          actionIcon={<Icon name="Store" size={14} />}
          onAction={() => navigate(storePath.home())}
        />
      </CheckoutLayout>
    );
  }

  return (
    <CheckoutLayout>
      {heading}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className={`${RESPONSIVE_GRID.split} items-start`}>
        <div className="space-y-8 min-w-0 lg:col-span-2">
          {!isDesktop && (
          <details className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] [&::-webkit-details-marker]:hidden">
              <span>{t('storefront.checkout.summaryTitle')}</span>
              {summaryTotalCop === null ? (
                <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('storefront.checkout.summaryTotalPending')}</span>
              ) : (
                <MoneyText amount={summaryTotalCop} size="sm" className="font-bold" />
              )}
            </summary>
            {cart && (
              <div>
                <CheckoutSummary
                  idPrefix={MOBILE_SUMMARY_PREFIX}
                  flat
                  cart={cart}
                  shippingCostCop={selectedDelivery ? selectedDelivery.costCop : null}
                  totalCop={serverTotalForSelectedDelivery}
                  deliveryEta={selectedDelivery?.estimatedDays}
                  discountCop={cart?.discountCop ?? 0}
                  couponCode={cart?.couponCode ?? null}
                  changeCouponHref={storePath.cart()}
                />
              </div>
            )}
          </details>
          )}

          {errorFields.length > 0 && (
            <CheckoutErrorSummary summaryRef={errorSummaryRef} errorFields={errorFields} errors={errors} onFocusField={setFocus} />
          )}

          <CheckoutContactAddressFields register={register} setValue={setValue} errors={errors} municipalities={municipalities} />

          {deliveryError ? (
            <ErrorState error={deliveryError} onRetry={() => void refetchDelivery()} />
          ) : (
            <OptionCardGroup
              name={CHECKOUT_FIELD_NAMES.deliveryOptionId}
              legend={t('storefront.checkout.deliverySection')}
              register={register('deliveryOptionId')}
              options={deliveryCards}
              isLoading={isLoadingDelivery}
              emptyMessage={t('storefront.checkout.deliveryNone')}
              loadingMessage={t('storefront.checkout.optionsLoading')}
              error={errors.deliveryOptionId?.message}
            />
          )}

          {paymentError ? (
            <ErrorState error={paymentError} onRetry={() => void refetchPayment()} />
          ) : (
            <OptionCardGroup
              name={CHECKOUT_FIELD_NAMES.paymentMethodKind}
              legend={t('storefront.checkout.paymentSection')}
              register={register('paymentMethodKind')}
              options={paymentCards}
              isLoading={isLoadingPayment}
              emptyMessage={t('storefront.checkout.paymentNone')}
              loadingMessage={t('storefront.checkout.optionsLoading')}
              error={errors.paymentMethodKind?.message}
            />
          )}
        </div>

        <div className="space-y-4 lg:sticky lg:top-24">
          {isDesktop && (
            <CheckoutSummary
              idPrefix={DESKTOP_SUMMARY_PREFIX}
              cart={cart}
              shippingCostCop={selectedDelivery ? selectedDelivery.costCop : null}
              totalCop={serverTotalForSelectedDelivery}
              deliveryEta={selectedDelivery?.estimatedDays}
              discountCop={cart?.discountCop ?? 0}
              couponCode={cart?.couponCode ?? null}
              changeCouponHref={storePath.cart()}
            />
          )}

          <CheckoutSellerInfo config={config} />

          <CheckoutConsentFields
            register={register}
            errors={errors}
            hasTermsPage={hasTermsPage}
            hasPrivacyPage={hasPrivacyPage}
            termsUrl={termsUrl}
            privacyUrl={privacyUrl}
          />

          {submitError !== null && submitError !== undefined && (
            <div>
              <ErrorState
                title={t('storefront.checkout.completeError')}
                message={t(checkoutErrorKey(submitError))}
                error={submitError}
              />
              {isCartConflict(submitError) && (
                <TextLink to={storePath.cart()} standalone className="text-sm">
                  {t('storefront.checkout.backToCart')}
                </TextLink>
              )}
            </div>
          )}

          {totalSyncFailed && selectedDelivery && (
            <ErrorState
              title={t('storefront.checkout.totalSyncError')}
              error={selectDelivery.error}
              onRetry={() => requestTotal(selectedDelivery.id)}
            />
          )}
          {!isOnline && (
            <p role="alert" className="text-sm font-medium text-[var(--color-danger-text)]">
              {t('storefront.checkout.offlineNotice')}
            </p>
          )}
          {isOnline && isTotalUnconfirmed && !totalSyncFailed && (
            <p role="status" className="text-sm text-[var(--color-text-muted)]">
              {selectDelivery.isPending ? t('storefront.checkout.totalSyncPending') : t('storefront.checkout.totalSyncBlocked')}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={isPlaceOrderBlocked}
            isLoading={completeCheckout.isPending || updateCheckout.isPending || isLeaving}
          >
            <Icon name="Lock" size={18} />
            <span>{completeCheckout.isPending || isLeaving ? t('storefront.checkout.placing') : t('storefront.checkout.placeOrder')}</span>
          </Button>
        </div>
      </form>
    </CheckoutLayout>
  );
};
