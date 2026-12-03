import { Icon } from '../atoms/Icon';
import React, { useRef, useState } from 'react';
import { Dialog } from './Dialog';
import { Button } from '../atoms/Button';
import { ExternalLink, ShieldCheck, AlertCircle } from 'lucide-react';
import { isAllowedCheckoutUrl, PLAN_ID_PREFIX, PLAN_EVENTS } from '@/shared/entitlements';
import { apiClient, newIdempotencyKey } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { analytics } from '@/shared/analytics';
import { useTranslation } from '@/shared/i18n';
import { z } from 'zod';
import { MoneyText } from '../molecules/MoneyText';

interface PaymentCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Clave del plan sin prefijo (p. ej. "pro"). */
  targetPlan: string;
  /** Periodo de cobro; el anual aplica el descuento que define el servidor. */
  interval?: BillingIntervalKey;
}

export type BillingIntervalKey = 'month' | 'year';

const checkoutSessionSchema = z.object({
  url: z.string().url(),
  amountCop: z.number().int().positive(),
});

/** Lleva a la pasarela alojada: el front nunca recibe ni pide datos de tarjeta. */
export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({ isOpen, onClose, targetPlan, interval }) => {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkoutSession, setCheckoutSession] = useState<z.infer<typeof checkoutSessionSchema> | null>(null);
  /** Mismo intento = misma clave: un doble clic o un reintento no crea otra sesión. Otro plan o periodo, o volver a
   * abrir el diálogo, es otro intento. */
  const attempt = useRef<{ choice: string; key: string } | null>(null);
  const idempotencyKeyFor = (choice: string): string => {
    if (attempt.current?.choice !== choice) attempt.current = { choice, key: newIdempotencyKey() };
    return attempt.current.key;
  };
  const handleClose = () => {
    attempt.current = null;
    setCheckoutSession(null);
    setError(null);
    onClose();
  };

  const handleProceed = async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (checkoutSession) {
        if (!isAllowedCheckoutUrl(checkoutSession.url)) throw new Error(t('billing.checkout.domainError'));
        window.location.assign(checkoutSession.url);
        return;
      }

      analytics.track(PLAN_EVENTS.checkoutStarted, { targetPlan, interval });
      const { data } = await apiClient.POST('/billing/checkout-sessions', {
        params: { header: { 'Idempotency-Key': idempotencyKeyFor(`${targetPlan}:${interval ?? ''}`) } },
        body: { planId: `${PLAN_ID_PREFIX}${targetPlan}`, ...(interval ? { interval } : {}) },
      });
      const parsed = checkoutSessionSchema.safeParse(data);
      if (!parsed.success) throw new Error(t('billing.checkout.sessionError'));
      if (!isAllowedCheckoutUrl(parsed.data.url)) throw new Error(t('billing.checkout.domainError'));
      setCheckoutSession(parsed.data);
    } catch (err: unknown) {
      const message = err instanceof Error && err.message ? err.message : t('billing.checkout.sessionError');
      setError(withRequestId(message, err, t('errors.requestId')));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog isOpen={isOpen} onClose={handleClose} dismissible={!isLoading} title={t('billing.checkout.title')} description={t('billing.checkout.description')}>
      <div className="space-y-4 py-2">
        <div className="p-4 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[var(--color-success-text)] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-[var(--color-text-muted)] space-y-1">
            <p className="font-semibold text-[var(--color-text)]">{t('billing.checkout.secureTitle')}</p>
            <p>{t('billing.checkout.secureBody')}</p>
          </div>
        </div>

        {checkoutSession ? (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <p className="text-sm font-medium text-[var(--color-text-muted)]">{t('billing.checkout.amountLabel')}</p>
            <MoneyText amount={checkoutSession.amountCop} mode="exact" size="lg" />
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('billing.checkout.amountDescription')}</p>
          </div>
        ) : null}

        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] text-xs rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={isLoading}><Icon name="X" size="sm" />
            {t('billing.checkout.cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={() => void handleProceed()} isLoading={isLoading} className="flex items-center gap-1.5"><Icon name="CreditCard" size="sm" />
            <span>{t(checkoutSession ? 'billing.checkout.proceed' : 'billing.checkout.prepare')}</span>
            {checkoutSession ? <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> : null}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
