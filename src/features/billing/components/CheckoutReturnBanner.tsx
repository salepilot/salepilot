import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { NoticeBar, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { CHECKOUT_RETURN_MAX_WAIT_MS, CHECKOUT_RETURN_POLL_MS, CHECKOUT_RETURN_TONE, type CheckoutReturnState } from '../api/billing.constants';
import { billingKeys } from '../api/queryKeys';
import { useInvoices } from '../api/useBilling';

/** Parámetro con el que la pasarela devuelve a la persona al panel (`/subscription?checkout=<referencia>`). */
export const CHECKOUT_RETURN_PARAM = 'checkout';

/**
 * Aviso al volver de la pasarela. El regreso del navegador NO activa nada: el plan lo activa el webhook en el servidor. Aquí solo se
 * espera y se muestra el resultado del último cobro (el historial lo entrega el servidor); al confirmarse se refresca el plan.
 * Si tarda más de un minuto se deja de consultar y se avisa que sigue en confirmación (el plan se actualizará al volver a abrir).
 */
export const CheckoutReturnBanner: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const isReturning = params.has(CHECKOUT_RETURN_PARAM);
  const [timedOut, setTimedOut] = useState(false);
  const startedAt = useRef<number | null>(null);

  const latest = useInvoices(isReturning, isReturning && !timedOut ? CHECKOUT_RETURN_POLL_MS : false).data?.[0];
  const settled = latest?.status === 'paid' || latest?.status === 'failed' || latest?.status === 'refunded';

  useEffect(() => {
    if (!isReturning || settled) return undefined;
    startedAt.current ??= Date.now();
    const remaining = Math.max(0, CHECKOUT_RETURN_MAX_WAIT_MS - (Date.now() - startedAt.current));
    const timer = window.setTimeout(() => setTimedOut(true), remaining);
    return () => window.clearTimeout(timer);
  }, [isReturning, settled]);

  useEffect(() => {
    if (latest?.status === 'paid' && isReturning) void queryClient.invalidateQueries({ queryKey: billingKeys.all });
  }, [latest?.status, isReturning, queryClient]);

  if (!isReturning) return null;

  const state: CheckoutReturnState = latest?.status === 'paid' ? 'paid' : latest?.status === 'failed' || latest?.status === 'refunded' ? 'failed' : timedOut ? 'pending' : 'confirming';
  const tone = CHECKOUT_RETURN_TONE[state];
  const icon = state === 'paid' ? <Icon name="Check" size={16} /> : state === 'failed' ? <Icon name="CircleX" size={16} /> : <Icon name="RefreshCw" size={16} />;
  const message = t(`billing.checkoutReturn.${state}`);

  const dismiss = () => {
    const next = new URLSearchParams(params);
    next.delete(CHECKOUT_RETURN_PARAM);
    setParams(next, { replace: true });
  };

  return <NoticeBar tone={tone} icon={icon} message={message} role="status" className="rounded-xl" onDismiss={dismiss} dismissLabel={t('billing.checkoutReturn.close')} />;
};
