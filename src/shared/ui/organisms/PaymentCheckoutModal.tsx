import { Icon } from '../atoms/Icon';
import React, { useEffect, useRef, useState } from 'react';
import { Dialog } from './Dialog';
import { Button } from '../atoms/Button';
import { ExternalLink, ShieldCheck, AlertCircle } from 'lucide-react';
import { isAllowedCheckoutUrl, PLAN_ID_PREFIX, PLAN_EVENTS } from '@/shared/entitlements';
import { ApiError, apiClient, newIdempotencyKey, serverErrorKey } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { analytics } from '@/shared/analytics';
import { useTranslation } from '@/shared/i18n';

interface PaymentCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Clave del plan sin prefijo (p. ej. "pro"). */
  targetPlan: string;
  /** Periodo de cobro; el anual aplica el descuento que define el servidor. */
  interval?: BillingIntervalKey;
}

export type BillingIntervalKey = 'month' | 'year';

/** Lleva a la pasarela alojada: el front nunca recibe ni pide datos de tarjeta. */
export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({ isOpen, onClose, targetPlan, interval }) => {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Mismo intento = misma clave: un doble clic o un reintento no crea otra sesión. Otro plan o periodo, o volver a
   * abrir el diálogo, es otro intento. */
  const attempt = useRef<{ choice: string; key: string } | null>(null);
  useEffect(() => {
    if (!isOpen) attempt.current = null;
  }, [isOpen]);
  const idempotencyKeyFor = (choice: string): string => {
    if (attempt.current?.choice !== choice) attempt.current = { choice, key: newIdempotencyKey() };
    return attempt.current.key;
  };

  const handleProceed = async () => {
    setIsLoading(true);
    setError(null);
    analytics.track(PLAN_EVENTS.checkoutStarted, { targetPlan, interval });

    try {
      const { data } = await apiClient.POST('/billing/checkout-sessions', { params: { header: { 'Idempotency-Key': idempotencyKeyFor(`${targetPlan}:${interval ?? ''}`) } }, body: { planId: `${PLAN_ID_PREFIX}${targetPlan}`, ...(interval ? { interval } : {}) } });
      const redirectUrl = data?.url;
      if (!redirectUrl) throw new Error(t('billing.checkout.sessionError'));
      if (!isAllowedCheckoutUrl(redirectUrl)) throw new Error(t('billing.checkout.domainError'));
      window.location.assign(redirectUrl);
    } catch (err: unknown) {
      // El texto de un error del servidor no se muestra crudo: solo los errores propios de este flujo traen su mensaje.
      const key = serverErrorKey(err);
      const message = key ? t(key) : err instanceof ApiError ? t('billing.checkout.sessionError') : err instanceof Error && err.message ? err.message : t('billing.checkout.sessionError');
      setError(withRequestId(message, err, t('errors.requestId')));
      setIsLoading(false);
    }
  };

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={t('billing.checkout.title')} description={t('billing.checkout.description')}>
      <div className="space-y-4 py-2">
        <div className="p-4 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[var(--color-success-text)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-[var(--color-text-muted)] space-y-1">
            <p className="font-semibold text-[var(--color-text)]">{t('billing.checkout.secureTitle')}</p>
            <p>{t('billing.checkout.secureBody')}</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}><Icon name="X" size="sm" />
            {t('billing.checkout.cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={() => void handleProceed()} isLoading={isLoading} className="flex items-center gap-1.5"><Icon name="CreditCard" size="sm" />
            <span>{t('billing.checkout.proceed')}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
