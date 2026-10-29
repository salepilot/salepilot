import React from 'react';
import { ShoppingCart, Check, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '../../atoms/Button';
import { useTranslation } from '@/shared/i18n';
import { BUTTON_VARIANT } from './addToCart.constants';

interface AddToCartButtonProps {
  status: 'idle' | 'loading' | 'success' | 'error' | 'disabled';
  reason?: string;
  onClick: () => void;
  className?: string;
  /** Sin icono: para tarjetas angostas donde el texto no cabe junto a él. */
  hideIcon?: boolean;
}

export const AddToCartButton: React.FC<AddToCartButtonProps> = ({
  status,
  reason,
  onClick,
  className,
  hideIcon = false,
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
          isSuccess ? 'bg-[var(--color-success)] hover:bg-[var(--color-success)] text-white border-[var(--color-success)]' : ''
        } ${isError ? 'border-[var(--color-danger)] text-[var(--color-danger)]' : ''} ${className}`}
        aria-busy={isLoading}
      >
        <span className={`flex items-center justify-center gap-2 ${isLoading ? 'opacity-0' : 'opacity-100'}`}>
          {isSuccess ? (
            <>
              <Check aria-hidden="true" className="w-5 h-5" />
              {t('storefront.ui.added')}
            </>
          ) : isError ? (
            <>
              <AlertCircle aria-hidden="true" className="w-5 h-5" />
              {t('storefront.ui.addError')}
            </>
          ) : (
            <>
              {!hideIcon && <ShoppingCart aria-hidden="true" className="w-5 h-5" />}
              {t('storefront.ui.addToCart')}
            </>
          )}
        </span>
        
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        )}
      </Button>
      {status === 'disabled' && reason && (
        <span className="text-[10px] text-[var(--color-danger)] font-medium text-center">
          {reason}
        </span>
      )}
    </div>
  );
};
