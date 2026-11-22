import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Dialog, FormField, Icon, Input, MoneyText, SegmentedControl, Textarea, useToast } from '@/shared/ui';
import { formatCurrencyCOP, useTranslation } from '@/shared/i18n';
import { parseMoneyInput } from '@/shared/commerce/money';
import { withRequestId } from '@/shared/api/errors';
import type { TranslationKey } from '@/shared/i18n/types';
import { MAX_REFUND_PESOS, REFUND_REASON } from '../api/payments.constants';
import { newRefundKey, useRequestOrderRefund } from '../api/useOrderRefunds';
import type { OrderViewModel } from '../api/mappers';
import { isAmbiguousFailure, refundErrorKey } from './refundErrors';

type RefundKind = 'total' | 'partial';

interface RefundFormValues {
  kind: RefundKind;
  amount: string;
  reason: string;
  confirmation: string;
}

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Caracteres que no forman parte de un monto escrito (dígitos y coma o punto decimal). */
const NOT_AMOUNT_CHAR = /[^\d.,]/g;

/** Mismas reglas que el servidor; el servidor sigue siendo quien decide. */
const createRefundSchema = (t: Translate, maxCop: number, orderNumber: string) =>
  z
    .object({
      kind: z.enum(['total', 'partial']),
      amount: z.string(),
      reason: z.string(),
      confirmation: z.string(),
    })
    .superRefine((values, context) => {
      const issue = (path: keyof RefundFormValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
      if (values.kind === 'partial') {
        const text = values.amount.trim();
        if (text === '') issue('amount', t('ordersUi.refund.dialog.errorAmountRequired'));
        else if (parseMoneyInput(text) === null || (parseMoneyInput(text) ?? 0) <= 0 || (parseMoneyInput(text) ?? 0) > MAX_REFUND_PESOS) issue('amount', t('ordersUi.refund.dialog.errorAmountInvalid'));
        else if ((parseMoneyInput(text) ?? 0) > maxCop) issue('amount', t('ordersUi.refund.dialog.errorAmountMax', { max: formatCurrencyCOP(maxCop) }));
      }
      const reason = values.reason.trim();
      if (reason.length < REFUND_REASON.min) issue('reason', t('ordersUi.refund.dialog.errorReasonShort'));
      else if (reason.length > REFUND_REASON.max) issue('reason', t('ordersUi.refund.dialog.errorReasonLong'));
      // Confirmar escribiendo el número del pedido evita reembolsar el pedido equivocado.
      if (values.confirmation.trim().toLowerCase() !== orderNumber.toLowerCase()) {
        issue('confirmation', t('ordersUi.refund.dialog.errorConfirmMismatch', { value: orderNumber }));
      }
    });

interface RefundOrderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  order: OrderViewModel;
  /** Pesos que aún se pueden devolver, según el servidor. */
  refundableCop: number;
}

/**
 * Reembolso total o parcial de un pedido pagado en línea (patrón P7, confirmación). Pensado para no devolver dinero de más ni dos
 * veces: tope que viene del servidor, motivo obligatorio, confirmación escribiendo el número del pedido, un solo envío a la vez y una
 * clave de idempotencia por intención. Nada cambia en pantalla hasta que el servidor responde.
 */
export const RefundOrderDialog: React.FC<RefundOrderDialogProps> = ({ isOpen, onClose, order, refundableCop }) => {
  const { t } = useTranslation();
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('ordersUi.refund.dialog.title', { number: order.orderNumber })}
      description={t('ordersUi.refund.dialog.description')}
      maxWidth="md"
      dismissible={false}
    >
      {isOpen && <RefundOrderForm order={order} refundableCop={refundableCop} onClose={onClose} />}
    </Dialog>
  );
};

const RefundOrderForm: React.FC<{ order: OrderViewModel; refundableCop: number; onClose: () => void }> = ({ order, refundableCop, onClose }) => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const refund = useRequestOrderRefund();
  // Una clave por intención. Solo se cambia tras un fallo que el servidor dijo con claridad; si no se sabe si llegó, se conserva.
  const [idempotencyKey, setIdempotencyKey] = useState(newRefundKey);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ambiguous, setAmbiguous] = useState(false);

  const schema = useMemo(() => createRefundSchema(t, refundableCop, order.orderNumber), [t, refundableCop, order.orderNumber]);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<RefundFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { kind: 'total', amount: '', reason: '', confirmation: '' },
  });

  const kind = useWatch({ control, name: 'kind' });
  const amountText = useWatch({ control, name: 'amount' });
  const amount = kind === 'total' ? refundableCop : parseMoneyInput(amountText) ?? 0;
  const amountRegistration = register('amount', {
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      // Solo dígitos y coma o punto decimal: sin signos ni otros separadores.
      event.target.value = event.target.value.replace(NOT_AMOUNT_CHAR, '');
    },
  });

  const submit = async (values: RefundFormValues) => {
    setErrorMessage(null);
    setAmbiguous(false);
    try {
      await refund.mutateAsync({
        orderId: order.id,
        idempotencyKey,
        reason: values.reason.trim(),
        ...(values.kind === 'partial' ? { amountCop: parseMoneyInput(values.amount) ?? 0 } : {}),
      });
      showSuccess(t(values.kind === 'total' ? 'ordersUi.refund.dialog.successTotal' : 'ordersUi.refund.dialog.success'));
      onClose();
    } catch (error: unknown) {
      if (isAmbiguousFailure(error)) {
        setAmbiguous(true);
        return;
      }
      setIdempotencyKey(newRefundKey());
      setErrorMessage(withRequestId(t(refundErrorKey(error)), error, t('errors.requestId')));
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4 text-sm text-[var(--color-text)]">
      {ambiguous && (
        <p role="alert" className="rounded-xl bg-[var(--color-warning-bg)] p-3 text-xs text-[var(--color-warning-text)]">
          {t('ordersUi.refund.dialog.ambiguous')}
        </p>
      )}
      {errorMessage && (
        <p role="alert" className="rounded-xl bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger-text)]">
          {errorMessage}
        </p>
      )}

      <SegmentedControl<RefundKind>
        label={t('ordersUi.refund.dialog.kind')}
        value={kind}
        onChange={(next) => setValue('kind', next, { shouldValidate: true })}
        options={[
          { value: 'total', label: t('ordersUi.refund.dialog.kindTotal') },
          { value: 'partial', label: t('ordersUi.refund.dialog.kindPartial') },
        ]}
        fill
      />

      {kind === 'partial' ? (
        <FormField
          label={t('ordersUi.refund.dialog.amount')}
          hint={t('ordersUi.refund.dialog.amountHint', { max: formatCurrencyCOP(refundableCop) })}
          error={errors.amount?.message}
          required
        >
          <Input {...amountRegistration} inputMode="decimal" autoComplete="off" maxLength={14} />
        </FormField>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-3">
          <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('ordersUi.refund.refundable')}</span>
          <MoneyText amount={refundableCop} mode="exact" size="lg" className="font-bold" />
        </div>
      )}

      <FormField label={t('ordersUi.refund.dialog.reason')} hint={t('ordersUi.refund.dialog.reasonHint')} error={errors.reason?.message} required>
        <Textarea {...register('reason')} maxLength={REFUND_REASON.max} rows={3} placeholder={t('ordersUi.refund.dialog.reasonPlaceholder')} />
      </FormField>

      <FormField
        label={t('ordersUi.refund.dialog.confirmLabel', { value: order.orderNumber })}
        hint={t('ordersUi.refund.dialog.confirmHint')}
        error={errors.confirmation?.message}
        required
      >
        <Input {...register('confirmation')} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
      </FormField>

      <p className="rounded-xl bg-[var(--color-surface-subtle)] p-3 text-xs font-semibold text-[var(--color-text)]">
        {t('ordersUi.refund.dialog.summary', { amount: formatCurrencyCOP(amount) })}
      </p>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={refund.isPending}>
          <Icon name="X" size={14} />
          <span>{t('ordersUi.refund.dialog.cancel')}</span>
        </Button>
        <Button type="submit" variant="danger" isLoading={refund.isPending} disabled={refundableCop <= 0}>
          <Icon name="Undo2" size={14} />
          <span>{t('ordersUi.refund.dialog.submit')}</span>
        </Button>
      </div>
    </form>
  );
};
