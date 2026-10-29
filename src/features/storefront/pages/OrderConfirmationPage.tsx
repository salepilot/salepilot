import React from 'react';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';

export const OrderConfirmationPage: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { data: order } = useQuery({
    queryKey: ['order', id],
    queryFn: async () => {
      const { data } = await api.GET('/store/orders/{id}', { params: { path: { id: id! } } });
      return data;
    },
    enabled: !!id,
  });

  return (
    <CheckoutLayout>
      <div className="max-w-2xl mx-auto py-12 text-center space-y-4">
        {order ? (
          <>
            <h1 className="text-3xl font-bold text-gray-900">{t('storefront.checkout.success')}</h1>
            <p className="text-lg text-gray-600">
              {t('storefront.checkout.orderNumber', { number: order.orderNumber })}
            </p>
          </>
        ) : (
          <p>{t('common.loading')}</p>
        )}
      </div>
    </CheckoutLayout>
  );
};
