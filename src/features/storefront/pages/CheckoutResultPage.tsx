import React, { useEffect } from 'react';
import { storePath } from '@/shared/navigation';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { EmptyState, Icon, Spinner } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ORDER_ID_PARAM } from '../hooks/checkout.constants';

/** Regreso desde la pasarela de pagos: redirige al pedido en cuanto llega su id. */
export const CheckoutResultPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = searchParams.get(ORDER_ID_PARAM);

  useEffect(() => {
    if (orderId) {
      navigate(storePath.order(orderId), { replace: true });
    }
  }, [orderId, navigate]);

  if (!orderId) {
    return (
      <CheckoutLayout>
        <EmptyState
          headingLevel="h1"
          title={t('storefront.checkout.resultMissingTitle')}
          description={t('storefront.checkout.resultMissingDesc')}
          actionLabel={t('storefront.cart.title')}
          actionIcon={<Icon name="ShoppingCart" size={14} />}
          onAction={() => navigate(storePath.cart())}
        />
      </CheckoutLayout>
    );
  }

  return (
    <CheckoutLayout>
      <div role="status" className="max-w-2xl mx-auto text-center py-12 flex flex-col items-center gap-3">
        <Spinner />
        <p className="text-lg text-[var(--color-text-muted)]">{t('storefront.checkout.resultProcessing')}</p>
      </div>
    </CheckoutLayout>
  );
};
