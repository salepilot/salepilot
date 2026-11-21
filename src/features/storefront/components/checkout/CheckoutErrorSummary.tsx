import React from 'react';
import type { FieldErrors } from 'react-hook-form';
import { TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { CheckoutFormValues, FieldName } from '../../model/checkoutForm';

interface CheckoutErrorSummaryProps {
  summaryRef: React.RefObject<HTMLDivElement | null>;
  errorFields: { name: FieldName; label: TranslationKey }[];
  errors: FieldErrors<CheckoutFormValues>;
  onFocusField: (name: FieldName) => void;
}

/** Resumen accesible de errores del formulario: cada línea lleva el foco a su campo. */
export const CheckoutErrorSummary: React.FC<CheckoutErrorSummaryProps> = ({ summaryRef, errorFields, errors, onFocusField }) => {
  const { t } = useTranslation();
  return (
    <div
      ref={summaryRef}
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
                onFocusField(name);
              }}
            >
              {t(label)}: {errors[name]?.message}
            </TextLink>
          </li>
        ))}
      </ul>
    </div>
  );
};
