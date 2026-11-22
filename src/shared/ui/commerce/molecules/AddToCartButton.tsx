import React from 'react';
import { Icon } from '../../atoms/Icon';
import { Button } from '../../atoms/Button';
import { useTranslation } from '@/shared/i18n';
import { BUTTON_VARIANT } from './addToCart.constants';

interface AddToCartButtonProps {
  status: 'idle' | 'loading' | 'success' | 'error' | 'disabled';
  reason?: string | undefined;
  onClick: () => void;
  className?: string | undefined;
  /** Sin icono: para tarjetas angostas donde el texto no cabe junto a él. */
  hideIcon?: boolean | undefined;
  /** Texto corto («Agregar») para tarjetas de dos columnas. */
  compact?: boolean | undefined;
}

export const AddToCartButton: React.FC<AddToCartButtonProps> = ({
  status,
  reason,
  onClick,
  className,
  hideIcon = false,
  compact = false,
}) => {
  const { t } = useTranslation();
  const isLoading = status === 'loading';
  const isSuccess = status === 'success';
  const isError = status === 'error';
  const isDisabled = status === 'disabled' || isLoading;

  const getVariant = () => {
    if (isSuccess) return BUTTON_VARIANT.success;
    if (isError) return BUTTON_VARIANT.error;
    return BUTTON_VARIANT.idle;
  };

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant={getVariant()}
        onClick={onClick}
        disabled={isDisabled}
        className={`w-full relative transition-all duration-300 ${
          isSuccess ? '!bg-[var(--color-success-bg)] hover:!bg-[var(--color-success-bg)] !text-[var(--color-success-text)] !border-[var(--color-success)]' : ''
        } ${isError ? 'border-[var(--color-danger)] text-[var(--color-danger)]' : ''} ${className}`}
        aria-busy={isLoading}
      >
        <span className={`flex items-center justify-center gap-2 ${isLoading ? 'opacity-0' : 'opacity-100'}`}>
          {isSuccess ? (
            <>
              <Icon name="Check" size={20} />
              {t('storefront.ui.added')}
            </>
          ) : isError ? (
            <>
              <Icon name="CircleAlert" size={20} />
              {t('storefront.ui.addError')}
            </>
          ) : (
            <>
              {!hideIcon && <Icon name="ShoppingCart" size={20} />}
              {t(compact ? 'storefront.ui.addShort' : 'storefront.ui.addToCart')}
            </>
          )}
        </span>
        
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Icon name="LoaderCircle" className="animate-spin" />
          </div>
        )}
      </Button>
      {status === 'disabled' && reason && (
        <span className="text-xs text-[var(--color-danger)] font-medium text-center">
          {reason}
        </span>
      )}
      {/* Región viva: anuncia agregado o error sin mover el foco (R10-TI-21). */}
      <span role="status" aria-live="polite" className="sr-only">
        {isSuccess ? t('storefront.ui.added') : isError ? t('storefront.ui.addError') : ''}
      </span>
    </div>
  );
};
