import React, { useEffect, useId, useRef, useState } from 'react';
import { Button, Icon, IconButton, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';
import { couponApplyErrorMessage, createCouponCodeSchema } from '../../model/coupon';

interface CheckoutCouponBoxProps {
  /** Código del cupón del carrito, o null. */
  appliedCode: string | null;
  /** Aplica el código ya validado; rechaza la promesa si el servidor lo niega. */
  onApply: (code: string) => Promise<void>;
  onRemove: () => Promise<void>;
}

/** Cupón con divulgación progresiva: nada premarcado, solo la persona escribe el código. */
export const CheckoutCouponBox: React.FC<CheckoutCouponBoxProps> = ({ appliedCode, onApply, onRemove }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [isOpen, setIsOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLDivElement>(null);
  const appliedRef = useRef<HTMLParagraphElement>(null);
  const focusTarget = useRef<'input' | 'applied' | 'toggle' | null>(null);

  useEffect(() => {
    const target = focusTarget.current;
    focusTarget.current = null;
    if (target === 'input') inputRef.current?.focus();
    if (target === 'applied') appliedRef.current?.focus();
    if (target === 'toggle') toggleRef.current?.querySelector('button')?.focus();
  });

  const open = () => {
    focusTarget.current = 'input';
    setIsOpen(true);
  };

  const apply = async () => {
    if (isApplying) return;
    const parsed = createCouponCodeSchema(t).safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t('storefront.cart.coupon.errorInvalid'));
      inputRef.current?.focus();
      return;
    }
    setError(null);
    setIsApplying(true);
    try {
      await onApply(parsed.data);
      focusTarget.current = 'applied';
      setNotice(null);
      setValue('');
      setIsOpen(false);
    } catch (failure: unknown) {
      setError(couponApplyErrorMessage(failure, t));
      inputRef.current?.focus();
    } finally {
      setIsApplying(false);
    }
  };

  const remove = async () => {
    setIsRemoving(true);
    try {
      await onRemove();
      focusTarget.current = 'toggle';
      setNotice(t('storefront.cart.coupon.removedStatus'));
    } catch {
      setNotice(null);
      setError(t('storefront.cart.coupon.errorRemove'));
    } finally {
      setIsRemoving(false);
    }
  };

  if (appliedCode) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
        <div className="flex items-center justify-between gap-3">
          <p ref={appliedRef} tabIndex={-1} role="status" className="min-w-0 break-words text-sm font-semibold text-[var(--color-success-text)] outline-none">
            <Icon name="Check" size={14} className="mr-1 inline" />
            {t('storefront.cart.coupon.appliedStatus', { code: appliedCode })}
          </p>
          <IconButton
            aria-label={t('storefront.cart.coupon.remove', { code: appliedCode })}
            icon={<Icon name="X" size={18} />}
            isLoading={isRemoving}
            onClick={() => void remove()}
          />
        </div>
        {isRemoving && <p role="status" className="sr-only">{t('storefront.cart.coupon.removing')}</p>}
        {error && <p role="alert" className="mt-2 text-sm font-medium text-[var(--color-danger-text)]">{error}</p>}
      </div>
    );
  }

  return (
    <div ref={toggleRef}>
      {notice && <p role="status" className="sr-only">{notice}</p>}
      {!isOpen ? (
        <Button variant="ghost" size="sm" aria-expanded={false} onClick={open}>
          <Icon name="Tag" size={16} />
          <span>{t('storefront.cart.coupon.toggle')}</span>
        </Button>
      ) : (
        <div className="space-y-2">
          <label htmlFor={inputId} className="block text-sm font-semibold text-[var(--color-text)]">
            {t('storefront.cart.coupon.fieldLabel')}
          </label>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Input
                ref={inputRef}
                id={inputId}
                value={value}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={64}
                error={error !== null}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => {
                  setValue(event.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(event) => {
                  // Enter aplica el cupón sin enviar ningún formulario que pueda envolver el campo.
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void apply();
                  }
                }}
              />
            </div>
            <Button variant="outline" isLoading={isApplying} disabled={!isOnline} onClick={() => void apply()}>
              <span>{isApplying ? t('storefront.cart.coupon.applying') : t('storefront.cart.coupon.apply')}</span>
            </Button>
          </div>
          {error && (
            <p id={errorId} role="alert" className="text-sm font-medium text-[var(--color-danger-text)]">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
