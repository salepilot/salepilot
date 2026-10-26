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
  // Use a real ID from router or state, mock for now as in the prompt
  const checkoutId = 'chk_123'; 
  const { deliveryOptions, paymentMethods, updateCheckout, completeCheckout } = useCheckout(checkoutId);
  const idempotencyKey = useIdempotencyKey(checkoutId);
  const navigate = useNavigate();

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(checkoutSchema),
  });

  const onSubmit = async (data: any) => {
    await updateCheckout.mutateAsync(data);
    const result = await completeCheckout.mutateAsync({ idempotencyKey });
    if (result && (result as any).order) {
      navigate(`/order/${(result as any).order.id}`);
    }
  };

  return (
    <CheckoutLayout>
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl mx-auto space-y-4">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">{t('storefront.checkout.title')}</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label={t('auth.name')} error={errors.fullName?.message as string}>
            <Input {...register('fullName')} placeholder={t('auth.name')} />
          </FormField>
          <FormField label={t('auth.email')} error={errors.email?.message as string}>
            <Input {...register('email')} type="email" placeholder="correo@ejemplo.com" />
          </FormField>
        </div>

        <FormField label={t('auth.phone')} error={errors.phone?.message as string}>
          <Input {...register('phone')} type="tel" placeholder="3001234567" />
        </FormField>

        <FormField label={t('storefront.checkout.shippingAddress')} error={errors.addressLine?.message as string}>
          <Input {...register('addressLine')} placeholder="Calle 100 # 15-20" />
        </FormField>

        <div className="grid grid-cols-2 gap-4">
          <FormField label="Departamento" error={errors.department?.message as string}>
            <Input {...register('department')} placeholder="Cundinamarca" />
          </FormField>
          <FormField label="Municipio" error={errors.city?.message as string}>
            <Input {...register('city')} placeholder="Bogotá" />
          </FormField>
        </div>

        {deliveryOptions && (
          <FormField label="Método de envío">
            <Select {...register('deliveryOptionId')}>
              {(deliveryOptions as any).items.map((opt: any) => (
                <option key={opt.id} value={opt.id}>{opt.name} - ${opt.costCop}</option>
              ))}
            </Select>
          </FormField>
        )}

        {paymentMethods && (
          <FormField label={t('storefront.checkout.paymentMethod')}>
            <Select {...register('paymentMethodKind')}>
              {(paymentMethods as any).items.map((meth: any) => (
                <option key={meth.id} value={meth.kind}>{meth.name}</option>
              ))}
            </Select>
          </FormField>
        )}

        <button 
          type="submit" 
          disabled={completeCheckout.isPending}
          className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold text-lg shadow-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
        >
          {completeCheckout.isPending ? t('common.loading') : t('storefront.checkout.placeOrder')}
        </button>
      </form>
    </CheckoutLayout>
  );
};
