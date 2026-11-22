import React, { useId, useRef, useState } from 'react';
import { Button, Dialog, MoneyText, PaymentCheckoutModal, useToast, Icon } from '@/shared/ui';
import { newIdempotencyKey } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { useTranslation, formatDate, formatNumber } from '@/shared/i18n';
import type { BillingInterval, PlanViewModel } from '../api/mappers';
import { CHANGE_MODE, FEATURE_LABEL, LIMIT_LABEL, PAID_PLAN_ID, type ChangeMode, type PlanChangeEffect } from '../api/billing.constants';
import { planPricing } from '../api/planPricing';
import { planLosses } from '../api/planLosses';
import { useChangePlan } from '../api/useBilling';

interface ChangePlanButtonProps {
  /** Plan al que se pasa. */
  target: PlanViewModel;
  /** Periodo de cobro: en `checkout` el que se eligió; en `change` el de la suscripción (el contrato no admite cambiarlo aquí). */
  interval: BillingInterval;
  /** `checkout`: primer pago en la pasarela alojada. `change`: ya tiene un plan de pago; el servidor aplica el cambio. */
  mode: ChangeMode;
  /** Cuándo rige el cambio: lo decide el servidor (`immediate` sube ya; `period_end` baja al final del periodo). */
  effect: PlanChangeEffect;
  /** Fin del periodo actual: cuándo rige una bajada. */
  currentPeriodEnd: Date | null;
  /** Plan actual: sirve para decir qué se pierde en una bajada (se compara por capacidades, no por nombre). */
  currentPlan?: PlanViewModel | undefined;
  /** Sin conexión no se ofrecen escrituras que van a fallar. */
  disabled?: boolean;
}

export const ChangePlanButton: React.FC<ChangePlanButtonProps> = ({ target, interval, mode, effect, currentPeriodEnd, currentPlan, disabled = false }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();
  const lossesTitleId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const changePlan = useChangePlan();
  /** Mismo intento = misma clave; se renueva cada vez que se abre el diálogo. */
  const idempotencyKey = useRef(newIdempotencyKey());
  const planId = target.id === 'business' ? PAID_PLAN_ID.business : PAID_PLAN_ID.pro;
  const { price, regularPrice, isYearly, hasPriceChange } = planPricing(target, interval);
  const isUpgrade = effect === 'immediate';
  const losses = isUpgrade ? null : planLosses(currentPlan, target);

  const whenText = isUpgrade
    ? t('billing.change.whenUp')
    : currentPeriodEnd
      ? t('billing.change.whenDown', { date: formatDate(currentPeriodEnd) })
      : t('billing.change.whenDownNoDate');

  const open = () => {
    idempotencyKey.current = newIdempotencyKey();
    setIsOpen(true);
  };

  const confirm = () =>
    changePlan.mutate(
      { planId, idempotencyKey: idempotencyKey.current },
      {
        onSuccess: ({ mode: appliedMode, effectiveAt }) => {
          setIsOpen(false);
          showSuccess(appliedMode === 'immediate' ? t('billing.change.doneNow', { plan: target.name }) : t('billing.change.doneLater', { plan: target.name, date: formatDate(effectiveAt) }));
        },
        onError: (error) => showError(withRequestId(t('billing.change.error'), error, t('errors.requestId'))),
      },
    );

  return (
    <>
      {mode === CHANGE_MODE.checkout ? (
        <PaymentCheckoutModal isOpen={isOpen} onClose={() => setIsOpen(false)} targetPlan={target.id} interval={interval} />
      ) : (
        <Dialog isOpen={isOpen} onClose={() => setIsOpen(false)} maxWidth="sm" title={t('billing.change.title', { plan: target.name })} description={whenText}>
          <div className="space-y-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
            <p className="font-bold text-[var(--color-text)]">
              <MoneyText amount={price.amount} mode="exact" size="lg" />
              <span className="text-sm font-normal text-[var(--color-text-muted)]">{t(isYearly ? 'billing.perYear' : 'billing.perMonth')}</span>
            </p>
            {hasPriceChange && (
              <p className="text-xs text-[var(--color-text-muted)]">
                {isYearly
                  ? t('billing.thenYearly', { price: regularPrice.formatted })
                  : t('billing.thenMonthly', { months: target.launchMonths, price: regularPrice.formatted })}
              </p>
            )}
            <p className="text-xs text-[var(--color-text-muted)]">{t('billing.change.sameInterval', { period: t(isYearly ? 'billing.periodYear' : 'billing.periodMonth') })}</p>
          </div>
          {losses && (
            <section aria-labelledby={lossesTitleId} className="mt-3 space-y-2 rounded-xl border border-[var(--color-border)] p-3">
              <h3 id={lossesTitleId} className="text-sm font-bold text-[var(--color-text)]">
                {t('billing.change.losesTitle')}
              </h3>
              {losses.features.length === 0 && losses.limits.length === 0 ? (
                <p className="text-xs text-[var(--color-text-muted)]">{t('billing.change.losesNothing')}</p>
              ) : (
                <ul className="space-y-1 text-xs text-[var(--color-text-muted)]">
                  {losses.features.map((feature) => {
                    const label = FEATURE_LABEL[feature];
                    if (!label) return null;
                    return (
                      <li key={feature} className="flex items-center gap-2">
                        <Icon name="Minus" size={14} className="shrink-0" />
                        <span>{t(label)}</span>
                      </li>
                    );
                  })}
                  {losses.limits.map(({ metric, from, to }) => {
                    const label = LIMIT_LABEL[metric];
                    if (!label) return null;
                    return (
                      <li key={metric} className="flex items-center gap-2">
                        <Icon name="Minus" size={14} className="shrink-0" />
                        <span>{t('billing.change.losesLimit', { limit: t(label), from: formatNumber(from), to: formatNumber(to) })}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsOpen(false)} disabled={changePlan.isPending}>
              <Icon name="ArrowLeft" size={16} />
              {t('billing.change.keep')}
            </Button>
            <Button variant="primary" isLoading={changePlan.isPending} onClick={confirm}>
              <Icon name="ArrowRightLeft" size={16} />
              {t('billing.change.confirm', { plan: target.name })}
            </Button>
          </div>
        </Dialog>
      )}
      <Button variant="primary" size="sm" onClick={open} disabled={disabled} className="w-full sm:w-auto text-xs">
        <Icon name="Sparkles" size={14} className="mr-1.5" /> {t('billing.changePlanTo', { plan: target.name })}
      </Button>
    </>
  );
};
