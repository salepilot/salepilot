import React from 'react';
import type { FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import { FormField, Input, Select } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { CITY_AUTOCOMPLETE, DEPARTMENT_AUTOCOMPLETE } from '../../hooks/departments.constants';
import { COLOMBIA_DEPARTMENTS } from '../../hooks/colombia.constants';
import type { CheckoutFormValues } from '../../model/checkoutForm';

interface CheckoutContactAddressFieldsProps {
  register: UseFormRegister<CheckoutFormValues>;
  setValue: UseFormSetValue<CheckoutFormValues>;
  errors: FieldErrors<CheckoutFormValues>;
  municipalities: readonly string[];
}

/** Secciones de contacto y dirección de entrega del checkout. */
export const CheckoutContactAddressFields: React.FC<CheckoutContactAddressFieldsProps> = ({ register, setValue, errors, municipalities }) => {
  const { t } = useTranslation();
  return (
    <>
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
    </>
  );
};
