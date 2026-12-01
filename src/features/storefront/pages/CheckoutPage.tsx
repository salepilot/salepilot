import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { storePath } from '@/shared/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { Button, Checkbox, EmptyState, ErrorState, FormField, Icon, Input, MoneyText, Select, Skeleton, TextLink } from '@/shared/ui';
import { useCart, useStoreConfig } from '@/shared/commerce';
import { ApiError } from '@/shared/api';
import { CONSUMER_AUTHORITY_URL, policyPath, safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { useRouteFocusAndTitle } from '@/shared/hooks/useRouteFocusAndTitle';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import type { TranslationKey } from '@/shared/i18n/types';
import { useCheckout } from '../hooks/useCheckout';
import { CITY_AUTOCOMPLETE, CITY_FIELD, DEPARTMENT_AUTOCOMPLETE } from '../hooks/departments.constants';
import { COLOMBIA_DEPARTMENTS } from '../hooks/colombia.constants';
import { isColombiaDepartment, isMunicipalityOf, municipalitiesOf } from '../hooks/colombia';
import { checkoutErrorKey, isCartConflict } from '../hooks/checkoutErrors';
import { CHECKOUT_FIELD_NAMES } from '../hooks/checkout.constants';
import { clearIdempotencyKey, useIdempotencyKey } from '../hooks/useIdempotencyKey';
import { CheckoutSummary } from '@/shared/ui/commerce/organisms/CheckoutSummary';
import { OptionCardGroup, type OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import { DESKTOP_NAV_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useMediaQuery } from '@/shared/hooks';

const PAYMENT_KINDS = ['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher'] as const;
const MOBILE_SUMMARY_PREFIX = 'checkout-mobile';
const DESKTOP_SUMMARY_PREFIX = 'checkout-desktop';
const COLOMBIAN_MOBILE = /^(\+?57)?\s?3\d{9}$/;

type Translate = (key: TranslationKey) => string;

const createCheckoutSchema = (t: Translate) =>
  z.object({
    fullName: z.string().trim().min(3, t('storefront.checkout.errFullName')),
    email: z.string().trim().email(t('storefront.checkout.errEmail')),
    phone: z.string().trim().regex(COLOMBIAN_MOBILE, t('storefront.checkout.errPhone')),
    addressLine: z.string().trim().min(5, t('storefront.checkout.errAddress')),
    department: z.string().refine((value: string): boolean => isColombiaDepartment(value), t('storefront.checkout.errDepartment')),
    city: z.string().min(1, t('storefront.checkout.errCity')),
    deliveryOptionId: z.string({ message: t('storefront.checkout.errDelivery') }).min(1, t('storefront.checkout.errDelivery')),
    paymentMethodKind: z.enum(PAYMENT_KINDS, { message: t('storefront.checkout.errPayment') }),
    acceptTerms: z.boolean().refine((accepted) => accepted, { message: t('storefront.checkout.errTerms') }),
    acceptDataProcessing: z.boolean().refine((accepted) => accepted, { message: t('storefront.checkout.errDataConsent') }),
  }).superRefine((values, context) => {
    if (isColombiaDepartment(values.department) && !isMunicipalityOf(values.department, values.city)) {
      context.addIssue({ code: 'custom', path: [CITY_FIELD], message: t('storefront.checkout.errCity') });
    }
  });

type CheckoutFormValues = z.infer<ReturnType<typeof createCheckoutSchema>>;
type FieldName = keyof CheckoutFormValues;

const FIELD_ORDER: { name: FieldName; label: TranslationKey }[] = [
  { name: 'fullName', label: 'storefront.checkout.fullName' },
  { name: 'email', label: 'storefront.checkout.email' },
  { name: 'phone', label: 'storefront.checkout.phone' },
  { name: 'addressLine', label: 'storefront.checkout.addressLine' },
  { name: 'department', label: 'storefront.checkout.departmentLabel' },
  { name: 'city', label: 'storefront.checkout.cityLabel' },
  { name: 'deliveryOptionId', label: 'storefront.checkout.deliverySection' },
  { name: 'paymentMethodKind', label: 'storefront.checkout.paymentSection' },
  { name: 'acceptTerms', label: 'storefront.checkout.acceptPrefix' },
  { name: 'acceptDataProcessing', label: 'storefront.checkout.dataConsentPrefix' },
];

const CheckoutSkeleton: React.FC = () => {
  const { t } = useTranslation();
  return (
  <div role="status" aria-busy="true" className={RESPONSIVE_GRID.split}>
    <span className="sr-only">{t('common.loading')}</span>
    <div className="space-y-4 lg:col-span-2">
      <Skeleton className="h-8 w-48 max-w-full rounded-lg" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
    <Skeleton className="h-96 w-full rounded-2xl" />
  </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: checkoutId = '' } = useParams<{ id: string }>();

  const { cart, isLoading: isCartLoading, error: cartError, refetch: refetchCart } = useCart();
  const { data: config, error: configError, refetch: refetchConfig } = useStoreConfig();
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
    openOrderSession,
  } = useCheckout(checkoutId);
  const idempotencyKey = useIdempotencyKey(checkoutId);

  const [serverTotal, setServerTotal] = useState<{ deliveryOptionId: string; cartTotalCop: number | null; totalCop: number } | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);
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
    defaultValues: { acceptTerms: false, acceptDataProcessing: false },
  });

  const selectedDeliveryId = useWatch({ control, name: 'deliveryOptionId' });
  const selectedDepartment = useWatch({ control, name: 'department' }) ?? '';
  const municipalities = municipalitiesOf(selectedDepartment);
  const selectedDelivery = deliveryOptions.find((option) => option.id === selectedDeliveryId);
  const cartTotalCop = cart?.totalCop ?? null;
  // Solo se muestra el total del servidor si corresponde al envío elegido y al carrito de ahora.
  const serverTotalForSelectedDelivery =
    selectedDelivery !== undefined && serverTotal?.deliveryOptionId === selectedDelivery.id && serverTotal.cartTotalCop === cartTotalCop
      ? serverTotal.totalCop
      : null;
  // Sin el total vigente no se puede confirmar: la persona debe ver cuánto paga antes de pedir.
  const isTotalPending = selectedDelivery !== undefined && serverTotalForSelectedDelivery === null;
  // Mismo criterio que CheckoutSummary: antes de elegir envío se muestra el total del carrito.
  const summaryTotalCop = serverTotalForSelectedDelivery ?? (selectedDelivery ? null : cart?.totalCop ?? null);

  // El total lo calcula el servidor: al elegir el envío se pide el total vigente.
  const { mutate: syncDelivery } = selectDelivery;
  const requestTotal = useCallback(() => {
    if (!selectedDeliveryId) return;
    syncDelivery(selectedDeliveryId, {
      onSuccess: (draft) =>
        setServerTotal(draft ? { deliveryOptionId: selectedDeliveryId, cartTotalCop, totalCop: draft.totalCop } : null),
    });
  }, [selectedDeliveryId, cartTotalCop, syncDelivery]);
  useEffect(() => {
    requestTotal();
  }, [requestTotal]);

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
    if (isTotalPending) return;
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
      // La sesión se abre antes de salir (pasarela o pedido). El pedido ya existe: si falla, la confirmación lo explica.
      await openOrderSession.mutateAsync({ orderId: result.order.id, token: result.orderAccessToken }).catch(() => undefined);
      const gatewayUrl = safeExternalUrl(result.paymentUrl);
      if (gatewayUrl) {
        window.location.assign(gatewayUrl);
        return;
      }
      navigate(storePath.order(result.order.id), { state: { orderNumber: result.order.orderNumber } });
    } catch (error: unknown) {
      if (error instanceof ApiError && error.code === 'policies_changed') {
        // Reaceptación: las políticas cambiaron mientras la persona compraba.
        setValue('acceptTerms', false);
        setValue('acceptDataProcessing', false);
        void refetchConfig();
      }
      if (error instanceof ApiError && error.code === 'shipping_changed') {
        // El negocio cambió el envío: se vuelven a leer las opciones y el total antes de que la persona confirme.
        setServerTotal(null);
        void refetchDelivery();
        requestTotal();
      }
      setSubmitError(error);
    }
  };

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
  const hasWithdrawalPolicy = Boolean(config?.policies.rightOfWithdrawal);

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

  if (!isLeaving && (!cart || cart.lines.length === 0)) {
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
                  withdrawalHref={hasWithdrawalPolicy ? policyPath('withdrawal') : undefined}
                />
              </div>
            )}
          </details>
          )}

          {errorFields.length > 0 && (
            <div
              ref={errorSummaryRef}
              tabIndex={-1}
              role="alert"
              aria-labelledby="checkout-error-summary-title"
              className="p-4 bg-[var(--color-danger-bg)] border border-[var(--color-danger)]/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-danger)]"
            >
              <h2 id="checkout-error-summary-title" className="font-bold text-[var(--color-danger-text)] text-sm mb-2">
                {t('storefront.checkout.errorSummaryTitle')}
              </h2>
              <ul className="list-disc list-inside text-sm text-[var(--color-danger-text)] space-y-1">
                {errorFields.map(({ name, label }) => (
                  <li key={name}>
                    <TextLink
                      href={`#${name}`}
                      tone="inherit"
                      onClick={(event) => {
                        event.preventDefault();
                        setFocus(name);
                      }}
                    >
                      {t(label)}: {errors[name]?.message}
                    </TextLink>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <section aria-labelledby="checkout-contact" className="space-y-4">
            <h2 id="checkout-contact" className="text-base font-bold text-[var(--color-text)]">
              {t('storefront.checkout.contactSection')}
            </h2>
            <div className={RESPONSIVE_GRID.form}>
              <FormField label={t('storefront.checkout.fullName')} error={errors.fullName?.message} required>
                <Input id="fullName" {...register('fullName')} placeholder={t('storefront.checkout.fullNamePlaceholder')} autoComplete="name" />
              </FormField>
              <FormField label={t('storefront.checkout.email')} error={errors.email?.message} required>
                <Input id="email" type="email" {...register('email')} placeholder={t('storefront.checkout.emailPlaceholder')} autoComplete="email" />
              </FormField>
            </div>
            <FormField label={t('storefront.checkout.phone')} error={errors.phone?.message} required>
              <Input id="phone" type="tel" inputMode="tel" {...register('phone')} placeholder={t('storefront.checkout.phonePlaceholder')} autoComplete="tel" />
            </FormField>
          </section>

          <section aria-labelledby="checkout-address" className="space-y-4">
            <h2 id="checkout-address" className="text-base font-bold text-[var(--color-text)]">
              {t('storefront.checkout.addressSection')}
            </h2>
            <FormField label={t('storefront.checkout.addressLine')} error={errors.addressLine?.message} required>
              <Input id="addressLine" {...register('addressLine')} placeholder={t('storefront.checkout.addressPlaceholder')} autoComplete="address-line1" />
            </FormField>
            <div className={RESPONSIVE_GRID.form}>
              <FormField label={t('storefront.checkout.departmentLabel')} error={errors.department?.message} required>
                <Select
                  id="department"
                  {...register('department', { onChange: () => setValue('city', '') })}
                  autoComplete={DEPARTMENT_AUTOCOMPLETE}
                  defaultValue=""
                >
                  <option value="">{t('storefront.checkout.departmentPlaceholder')}</option>
                  {COLOMBIA_DEPARTMENTS.map((department) => (
                    <option key={department} value={department}>{department}</option>
                  ))}
                </Select>
              </FormField>
              <FormField label={t('storefront.checkout.cityLabel')} error={errors.city?.message} required>
                <Select id="city" {...register('city')} autoComplete={CITY_AUTOCOMPLETE} disabled={municipalities.length === 0} defaultValue="">
                  <option value="">
                    {municipalities.length === 0 ? t('storefront.checkout.cityChooseDepartment') : t('storefront.checkout.cityPlaceholder')}
                  </option>
                  {municipalities.map((municipality) => (
                    <option key={municipality} value={municipality}>{municipality}</option>
                  ))}
                </Select>
              </FormField>
            </div>
          </section>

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
          {isDesktop && cart && (
            <CheckoutSummary
              idPrefix={DESKTOP_SUMMARY_PREFIX}
              cart={cart}
              shippingCostCop={selectedDelivery ? selectedDelivery.costCop : null}
              totalCop={serverTotalForSelectedDelivery}
              deliveryEta={selectedDelivery?.estimatedDays}
              withdrawalHref={hasWithdrawalPolicy ? policyPath('withdrawal') : undefined}
            />
          )}

          <div className="space-y-1">
            <Checkbox
              id="acceptTerms"
              error={Boolean(errors.acceptTerms)}
              {...register('acceptTerms')}
              label={
                <>
                  {t('storefront.checkout.acceptPrefix')}
                  {hasTermsPage ? (
                    <TextLink href={policyPath('terms')} external underline="always">
                      {t('storefront.checkout.termsLink')}
                      <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
                    </TextLink>
                  ) : termsUrl ? (
                    <TextLink href={termsUrl} external underline="always">
                      {t('storefront.checkout.termsLink')}
                      <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
                    </TextLink>
                  ) : (
                    t('storefront.checkout.termsLink')
                  )}
                  .
                </>
              }
            />
            {errors.acceptTerms && (
              <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                {errors.acceptTerms.message}
              </p>
            )}
            <Checkbox
              id="acceptDataProcessing"
              error={Boolean(errors.acceptDataProcessing)}
              {...register('acceptDataProcessing')}
              label={
                <>
                  {t('storefront.checkout.dataConsentPrefix')}
                  {hasPrivacyPage ? (
                    <TextLink href={policyPath('privacy')} external underline="always">
                      {t('storefront.checkout.dataConsentLink')}
                      <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
                    </TextLink>
                  ) : privacyUrl ? (
                    <TextLink href={privacyUrl} external underline="always">
                      {t('storefront.checkout.dataConsentLink')}
                      <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
                    </TextLink>
                  ) : (
                    t('storefront.checkout.dataConsentLink')
                  )}
                  .
                </>
              }
            />
            {errors.acceptDataProcessing && (
              <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                {errors.acceptDataProcessing.message}
              </p>
            )}
            <p className="text-xs text-[var(--color-text-muted)]">
              {t('storefront.checkout.sicBefore')}{' '}
              <TextLink href={CONSUMER_AUTHORITY_URL} external underline="always">
                {t('storefront.checkout.sicLink')}
              </TextLink>
              {t('storefront.checkout.sicAfter')}
            </p>
            <TextLink href={storePath.policies()} external standalone className="text-xs">
              {t('storefront.checkout.legalCenterLink')}
            </TextLink>
          </div>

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

          {configError && !config && (
            <ErrorState title={t('storefront.checkout.loadError')} error={configError} onRetry={() => void refetchConfig()} />
          )}

          {selectDelivery.isError && isTotalPending && (
            <ErrorState title={t('storefront.checkout.totalError')} error={selectDelivery.error} onRetry={requestTotal} />
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth disabled={isTotalPending || !config} isLoading={completeCheckout.isPending || updateCheckout.isPending || isLeaving}>
            <Icon name="Lock" size={18} />
            <span>{completeCheckout.isPending || isLeaving ? t('storefront.checkout.placing') : t('storefront.checkout.placeOrder')}</span>
          </Button>
        </div>
      </form>
    </CheckoutLayout>
  );
};
