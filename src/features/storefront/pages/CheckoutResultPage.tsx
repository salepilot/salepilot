import React, { useEffect } from 'react';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { useSearchParams, useNavigate } from 'react-router-dom';

export const CheckoutResultPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = searchParams.get('orderId');

  useEffect(() => {
    if (orderId) {
      navigate(`/order/${orderId}`);
    }
  }, [orderId, navigate]);

  return (
    <CheckoutLayout>
      <div className="max-w-2xl mx-auto text-center py-12">
        <p className="text-lg text-gray-600">Procesando tu pago, por favor espera...</p>
      </div>
    </CheckoutLayout>
  );
};
