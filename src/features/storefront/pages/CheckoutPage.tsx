import React, { useEffect, useMemo, useRef, useState } from 'react';
import { storePath } from '@/shared/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Truck, Store, CreditCard, Banknote, Landmark, Wallet, AlertCircle } from 'lucide-react';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { Button, Checkbox, EmptyState, ErrorState, FormField, Icon, Input, Select, Skeleton } from '@/shared/ui';
import { useCart, useStoreConfig } from '@/shared/commerce';
import { policyPath, safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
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

const PAYMENT_KINDS = ['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher'] as const;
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
];

const CheckoutSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="grid lg:grid-cols-[1fr_380px] gap-8">
    <div className="space-y-4">
      <Skeleton className="h-8 w-48 max-w-full rounded-lg" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
    <Skeleton className="h-96 w-full rounded-2xl" />
  </div>
);

export const CheckoutPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: checkoutId = '' } = useParams<{ id: string }>();

  const { cart, isLoading: isCartLoading, error: cartError, refetch: refetchCart } = useCart();
  const { data: config } = useStoreConfig();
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
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);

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
    defaultValues: { acceptTerms: false },
  });

  const selectedDeliveryId = useWatch({ control, name: 'deliveryOptionId' });
  const selectedDepartment = useWatch({ control, name: 'department' }) ?? '';
  const municipalities = municipalitiesOf(selectedDepartment);
  const selectedDelivery = deliveryOptions.find((option) => option.id === selectedDeliveryId);
  // Solo se muestra el total del servidor si corresponde al envío que está elegido ahora.
  const serverTotalForSelectedDelivery =
    selectedDelivery !== undefined && serverTotal?.deliveryOptionId === selectedDelivery.id
      ? serverTotal.totalCop
      : null;

  // El total lo calcula el servidor: al elegir el envío se pide el total vigente.
  const { mutate: syncDelivery } = selectDelivery;
  useEffect(() => {
    if (!selectedDeliveryId) return;
    syncDelivery(selectedDeliveryId, {
      onSuccess: (draft) =>
        setServerTotal(draft ? { deliveryOptionId: selectedDeliveryId, totalCop: draft.totalCop } : null),
    });
  }, [selectedDeliveryId, syncDelivery]);

  const errorFields = FIELD_ORDER.filter(({ name }) => errors[name]);
  useEffect(() => {
    if (errorFields.length > 0 && submitCount > 0) errorSummaryRef.current?.focus();
  }, [errorFields.length, submitCount]);

  useEffect(() => {
    h1Ref.current?.focus();
  }, [isCartLoading]);

  const onSubmit = async (values: CheckoutFormValues) => {
    setSubmitError(null);
    try {
      await updateCheckout.mutateAsync({
        contact: { fullName: values.fullName, email: values.email, phone: values.phone },
        shippingAddress: { addressLine: values.addressLine, city: values.city, department: values.department },
        deliveryOptionId: values.deliveryOptionId,
        paymentMethodKind: values.paymentMethodKind,
      });
      const result = await completeCheckout.mutateAsync({ idempotencyKey });
      if (!result) return;
      clearIdempotencyKey(checkoutId);
      const gatewayUrl = safeExternalUrl(result.paymentUrl);
      if (gatewayUrl) {
        window.location.assign(gatewayUrl);
        return;
      }
      navigate(storePath.order(result.order.id));
    } catch (error: unknown) {
      setSubmitError(error);
    }
  };

  const deliveryCards: OptionCard[] = deliveryOptions.map((option) => ({
    id: option.id,
    value: option.id,
    title: option.name,
    description: t('storefront.checkout.deliveryEta', { eta: option.estimatedDays }),
    trailing: formatCurrencyCOP(option.costCop),
    icon: option.name.toLowerCase().includes('tienda') || option.name.toLowerCase().includes('local') ? Store : Truck,
  }));
  const paymentCards: OptionCard[] = paymentMethods.map((method) => {
    let PaymentIcon = CreditCard;
    if (method.kind === 'bank_transfer') PaymentIcon = Landmark;
    if (method.kind === 'cash_on_delivery') PaymentIcon = Banknote;
    if (method.kind === 'cash_voucher') PaymentIcon = Wallet;

    return {
      id: method.id,
      value: method.kind,
      title: method.name,
      description: method.instructions ?? undefined,
      icon: PaymentIcon,
    };
  });

  const termsUrl = safeExternalUrl(config?.termsUrl);
  const privacyUrl = safeExternalUrl(config?.privacyUrl);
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

  if (!cart || cart.lines.length === 0) {
    return (
      <CheckoutLayout>
        {heading}
        <EmptyState
          title={t('storefront.checkout.cartEmpty')}
          description={t('storefront.checkout.cartEmptyDesc')}
          actionLabel={t('storefront.checkout.backToStore')}
          onAction={() => navigate(storePath.home())}
        />
      </CheckoutLayout>
    );
  }

  return (
    <CheckoutLayout>
      {heading}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid lg:grid-cols-[1fr_380px] gap-8 items-start">
        <div className="space-y-8 min-w-0">
          {errorFields.length > 0 && (
            <div
              ref={errorSummaryRef}
              tabIndex={-1}
              role="alert"
              className="p-4 bg-[var(--color-danger-bg)] border border-[var(--color-danger)]/30 rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--color-danger)]"
            >
              <h2 className="font-bold text-[var(--color-danger-text)] text-sm mb-2 flex items-center gap-2">
                <Icon icon={AlertCircle} size="sm" variant="danger" aria-hidden="true" />
                {t('storefront.checkout.errorSummaryTitle')}
              </h2>
              <ul className="list-disc list-inside text-sm text-[var(--color-danger-text)] space-y-1">
                {errorFields.map(({ name, label }) => (
                  <li key={name}>
                    <a
                      href={`#${name}`}
                      className="underline"
                      onClick={(event) => {
                        event.preventDefault();
                        setFocus(name);
                      }}
                    >
                      {t(label)}: {errors[name]?.message}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <section aria-labelledby="checkout-contact" className="space-y-4">
            <h2 id="checkout-contact" className="text-base font-bold text-[var(--color-text)]">
              {t('storefront.checkout.contactSection')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
          <CheckoutSummary
            cart={cart}
            shippingCostCop={selectedDelivery ? selectedDelivery.costCop : null}
            totalCop={serverTotalForSelectedDelivery}
            deliveryEta={selectedDelivery?.estimatedDays}
            withdrawalHref={hasWithdrawalPolicy ? policyPath('withdrawal') : undefined}
          />

          <div className="space-y-1">
            <Checkbox
              id="acceptTerms"
              error={Boolean(errors.acceptTerms)}
              {...register('acceptTerms')}
              label={
                <>
                  {t('storefront.checkout.acceptPrefix')}
                  {termsUrl ? (
                    <a href={termsUrl} target="_blank" rel="noopener noreferrer" className="underline text-[var(--color-primary)]">
                      {t('storefront.checkout.termsLink')}
                      <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
                    </a>
                  ) : (
                    t('storefront.checkout.termsLink')
                  )}
                  {t('storefront.checkout.acceptAnd')}
                  {privacyUrl ? (
                    <a href={privacyUrl} target="_blank" rel="noopener noreferrer" className="underline text-[var(--color-primary)]">
                      {t('storefront.checkout.privacyLink')}
                      <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
                    </a>
                  ) : (
                    t('storefront.checkout.privacyLink')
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
          </div>

          {submitError !== null && submitError !== undefined && (
            <div>
              <ErrorState
                title={t('storefront.checkout.completeError')}
                message={t(checkoutErrorKey(submitError))}
                error={submitError}
              />
              {isCartConflict(submitError) && (
                <Link to={storePath.cart()} className="inline-flex min-h-[44px] items-center underline text-[var(--color-primary)] text-sm">
                  {t('storefront.checkout.backToCart')}
                </Link>
              )}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" fullWidth isLoading={completeCheckout.isPending || updateCheckout.isPending}>
            {completeCheckout.isPending ? t('storefront.checkout.placing') : t('storefront.checkout.placeOrder')}
          </Button>
        </div>
      </form>
    </CheckoutLayout>
  );
};
