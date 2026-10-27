import React from 'react';
import { Input } from '../../atoms/Input';
import { FormField } from '../../molecules/FormField';

import { useTranslation } from '@/shared/i18n';

export const CheckoutForm: React.FC = () => {
  const { t } = useTranslation();

  return (
    <form className="flex flex-col gap-4">
      <FormField label={t('auth.name')}>
        <Input placeholder={t('auth.name')} />
      </FormField>
      <FormField label={t('auth.phone')}>
        <Input type="tel" placeholder="300 123 4567" />
      </FormField>
      <FormField label={t('storefront.checkout.shippingAddress')}>
        <Input placeholder={t('storefront.checkout.shippingAddress')} />
      </FormField>
      <FormField label={t('storefront.checkout.department')}>
        <Input placeholder={t('storefront.checkout.department')} />
      </FormField>
      <FormField label={t('storefront.checkout.city')}>
        <Input placeholder={t('storefront.checkout.city')} />
      </FormField>
    </form>
  );
};
