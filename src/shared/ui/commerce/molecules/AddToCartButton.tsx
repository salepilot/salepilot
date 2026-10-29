import React from 'react';
import { ShoppingCart, Check, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '../../atoms/Button';

interface AddToCartButtonProps {
  status: 'idle' | 'loading' | 'success' | 'error' | 'disabled';
  reason?: string;
  onClick: () => void;
  className?: string;
}

export const AddToCartButton: React.FC<AddToCartButtonProps> = ({
  status,
  reason,
  onClick,
  className,
}) => {
  const isLoading = status === 'loading';
  const isSuccess = status === 'success';
  const isError = status === 'error';
  const isDisabled = status === 'disabled' || isLoading;

  const getVariant = () => {
    if (isSuccess) return 'secondary'; // or a green variant if available
    if (isError) return 'outline';
    return 'primary';
  };

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant={getVariant()}
        onClick={onClick}
        disabled={isDisabled}
        className={`w-full relative transition-all duration-300 ${
          isSuccess ? 'bg-green-600 hover:bg-green-700 text-white border-green-600' : ''
        } ${isError ? 'border-red-500 text-red-600' : ''} ${className}`}
        aria-busy={isLoading}
      >
        <span className={`flex items-center justify-center gap-2 ${isLoading ? 'opacity-0' : 'opacity-100'}`}>
          {isSuccess ? (
            <>
              <Check className="w-5 h-5" />
              ¡Agregado!
            </>
          ) : isError ? (
            <>
              <AlertCircle className="w-5 h-5" />
              Error
            </>
          ) : (
            <>
              <ShoppingCart className="w-5 h-5" />
              Agregar al carrito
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
        <span className="text-[10px] text-red-500 font-medium text-center">
          {reason}
        </span>
      )}
    </div>
  );
};
