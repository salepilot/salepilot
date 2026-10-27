import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { Input, FormField, Select } from '@/shared/ui';
import { useCheckout } from '../hooks/useCheckout';
import { useIdempotencyKey } from '../hooks/useIdempotencyKey';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';

const checkoutSchema = z.object({
  fullName: z.string().min(3),
  email: z.string().email(),
  phone: z.string().min(10),
  addressLine: z.string().min(5),
  city: z.string().min(2),
  department: z.string().min(2),
  deliveryOptionId: z.string().min(1),
  paymentMethodKind: z.enum(['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher']),
});

export const CheckoutPage: React.FC = () => {
  const { t } = useTranslation();
  const checkoutId = 'chk_123'; 
  const { deliveryOptions, paymentMethods, updateCheckout, completeCheckout } = useCheckout(checkoutId);
  const idempotencyKey = useIdempotencyKey(checkoutId);
  const navigate = useNavigate();
  const errorSummaryRef = React.useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, submitCount },
  } = useForm({
    resolver: zodResolver(checkoutSchema),
  });

  const errorKeys = Object.keys(errors);

  useEffect(() => {
    if (errorKeys.length > 0 && submitCount > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [errorKeys.length, submitCount]);

  const onSubmit = async (data: any) => {
    await updateCheckout.mutateAsync(data);
    const result = await completeCheckout.mutateAsync({ idempotencyKey });
    if (result && (result as any).order) {
      navigate(`/order/${(result as any).order.id}`);
    }
  };

  const onError = () => {
    setTimeout(() => {
      errorSummaryRef.current?.focus();
    }, 50);
  };

  return (
    <CheckoutLayout>
      <form
        onSubmit={handleSubmit(onSubmit, onError)}
        className="max-w-2xl mx-auto space-y-6"
        noValidate
      >
        <h1 className="text-2xl font-bold text-gray-900 mb-2">{t('storefront.checkout.title')}</h1>

        {errorKeys.length > 0 && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role="alert"
            aria-labelledby="error-summary-title"
            className="p-4 bg-red-50 border border-red-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            <h2 id="error-summary-title" className="font-bold text-red-800 text-sm mb-2">
              Por favor corrige los siguientes errores antes de continuar:
            </h2>
            <ul className="list-disc list-inside text-xs text-red-700 space-y-1">
              {errors.fullName && (
                <li>
                  <a href="#fullName" className="underline hover:text-red-900">
                    Nombre completo: {errors.fullName.message as string}
                  </a>
                </li>
              )}
              {errors.email && (
                <li>
                  <a href="#email" className="underline hover:text-red-900">
                    Correo electrónico: {errors.email.message as string}
                  </a>
                </li>
              )}
              {errors.phone && (
                <li>
                  <a href="#phone" className="underline hover:text-red-900">
                    Teléfono: {errors.phone.message as string}
                  </a>
                </li>
              )}
              {errors.addressLine && (
                <li>
                  <a href="#addressLine" className="underline hover:text-red-900">
                    Dirección de envío: {errors.addressLine.message as string}
                  </a>
                </li>
              )}
              {errors.department && (
                <li>
                  <a href="#department" className="underline hover:text-red-900">
                    Departamento: {errors.department.message as string}
                  </a>
                </li>
              )}
              {errors.city && (
                <li>
                  <a href="#city" className="underline hover:text-red-900">
                    Municipio / Ciudad: {errors.city.message as string}
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label={t('auth.name')} error={errors.fullName?.message as string} required>
            <Input
              id="fullName"
              {...register('fullName')}
              placeholder={t('auth.name')}
              autoComplete="name"
            />
          </FormField>
          <FormField label={t('auth.email')} error={errors.email?.message as string} required>
            <Input
              id="email"
              {...register('email')}
              type="email"
              placeholder="correo@ejemplo.com"
              autoComplete="email"
            />
          </FormField>
        </div>

        <FormField label={t('auth.phone')} error={errors.phone?.message as string} required>
          <Input
            id="phone"
            {...register('phone')}
            type="tel"
            placeholder="3001234567"
            autoComplete="tel"
          />
        </FormField>

        <FormField label={t('storefront.checkout.shippingAddress')} error={errors.addressLine?.message as string} required>
          <Input
            id="addressLine"
            {...register('addressLine')}
            placeholder="Calle 100 # 15-20"
            autoComplete="street-address"
          />
        </FormField>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Departamento" error={errors.department?.message as string} required>
            <Input
              id="department"
              {...register('department')}
              placeholder="Cundinamarca"
              autoComplete="address-level1"
            />
          </FormField>
          <FormField label="Municipio / Ciudad" error={errors.city?.message as string} required>
            <Input
              id="city"
              {...register('city')}
              placeholder="Bogotá"
              autoComplete="address-level2"
            />
          </FormField>
        </div>

        {deliveryOptions && (
          <FormField label="Método de envío">
            <Select id="deliveryOptionId" {...register('deliveryOptionId')}>
              {(deliveryOptions as any).items.map((opt: any) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name} - ${opt.costCop}
                </option>
              ))}
            </Select>
          </FormField>
        )}

        {paymentMethods && (
          <FormField label={t('storefront.checkout.paymentMethod')}>
            <Select id="paymentMethodKind" {...register('paymentMethodKind')}>
              {(paymentMethods as any).items.map((meth: any) => (
                <option key={meth.id} value={meth.kind}>
                  {meth.name}
                </option>
              ))}
            </Select>
          </FormField>
        )}

        <button 
          type="submit" 
          disabled={completeCheckout.isPending}
          className="w-full bg-blue-600 text-white py-4 min-h-[48px] rounded-xl font-bold text-lg shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-300 transition-colors disabled:opacity-50 touch-target"
        >
          {completeCheckout.isPending ? t('common.loading') : t('storefront.checkout.placeOrder')}
        </button>
      </form>
    </CheckoutLayout>
  );
};
