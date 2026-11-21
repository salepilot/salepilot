import React from 'react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Checkbox, TextLink } from '@/shared/ui';
import { CONSUMER_AUTHORITY_URL, policyPath, safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { storePath } from '@/shared/navigation';
import type { CheckoutFormValues } from '../../model/checkoutForm';

interface CheckoutConsentFieldsProps {
  register: UseFormRegister<CheckoutFormValues>;
  errors: FieldErrors<CheckoutFormValues>;
  hasTermsPage: boolean;
  hasPrivacyPage: boolean;
  termsUrl: ReturnType<typeof safeExternalUrl>;
  privacyUrl: ReturnType<typeof safeExternalUrl>;
}

/** Aceptación de términos y tratamiento de datos, con el aviso de la SIC y el centro legal. */
export const CheckoutConsentFields: React.FC<CheckoutConsentFieldsProps> = ({ register, errors, hasTermsPage, hasPrivacyPage, termsUrl, privacyUrl }) => {
  const { t } = useTranslation();
  return (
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
  );
};
