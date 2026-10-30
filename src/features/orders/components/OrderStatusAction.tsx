import React, { useState } from 'react';
import { Button, Dialog, Icon } from '@/shared/ui';
import { ApiError } from '@/shared/api';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useUpdateOrderStatus } from '../api/useOrderMutations';
import type { OrderViewModel } from '../api/mappers';
import { ORDER_ERROR_CODES, ORDER_TRANSITIONS, OWNER_ADMIN_ONLY_STATUSES, type OrderStatus } from '../api/orders.constants';
import { ORDER_ACTION_LABEL, ORDER_STATUS_LABEL } from '../api/orderLabels.constants';

interface OrderStatusActionProps {
  order: OrderViewModel;
  onRefreshNeeded?: () => void;
}

const errorMessageKey = (error: unknown): TranslationKey => {
  if (error instanceof ApiError) {
    if (error.code === ORDER_ERROR_CODES.conflict) return 'ordersUi.action.conflict';
    if (error.code === ORDER_ERROR_CODES.invalidTransition) return 'ordersUi.action.invalidTransition';
    if (error.status === 403) return 'ordersUi.action.forbidden';
  }
  return 'ordersUi.action.genericError';
};

export const OrderStatusAction: React.FC<OrderStatusActionProps> = ({ order, onRefreshNeeded }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const updateStatus = useUpdateOrderStatus();

  const [selected, setSelected] = useState<OrderStatus | null>(null);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  if (!can(user?.role, 'orders:write')) {
    return <span className="text-xs text-[var(--color-text-muted)] italic">{t('ordersUi.action.restricted')}</span>;
  }

  const isOwnerOrAdmin = user?.role === 'owner' || user?.role === 'admin';
  const options = ORDER_TRANSITIONS[order.orderStatus].filter(
    (status) => isOwnerOrAdmin || !OWNER_ADMIN_ONLY_STATUSES.includes(status),
  );

  const confirmChange = async () => {
    if (!selected) return;
    setErrorKey(null);
    setSucceeded(false);
    try {
      await updateStatus.mutateAsync({ id: order.id, orderStatus: selected, fromStatus: order.orderStatus });
      setSucceeded(true);
    } catch (error: unknown) {
      setErrorKey(errorMessageKey(error));
    } finally {
      setSelected(null);
    }
  };

  const isConflict = errorKey === 'ordersUi.action.conflict';

  return (
    <div className="space-y-3">
      {succeeded && (
        <div role="status" className="p-3 bg-[var(--color-success-bg)] text-[var(--color-success-text)] text-xs rounded-xl flex items-center gap-2">
          <Icon icon={CheckCircle2} size="sm" variant="success" aria-hidden="true" />
          <span>{t('ordersUi.action.success')}</span>
        </div>
      )}

      {errorKey && (
        <div role="alert" className="p-3 bg-[var(--color-warning-bg)] border border-[var(--color-warning)] text-[var(--color-warning-text)] text-xs rounded-xl flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <Icon icon={AlertTriangle} size="sm" variant="warning" className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t(errorKey)}</span>
          </div>
          {isConflict && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setErrorKey(null);
                onRefreshNeeded?.();
              }}
              className="self-end text-xs flex items-center gap-1"
            >
              <Icon icon={RefreshCw} size="xs" aria-hidden="true" />
              <span>{t('ordersUi.action.reload')}</span>
            </Button>
          )}
        </div>
      )}

      {options.length > 0 && !isConflict && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('ordersUi.action.changeState')}</span>
          {options.map((status) => (
            <Button
              key={status}
              variant={status === 'cancelled' ? 'danger' : 'outline'}
              size="sm"
              onClick={() => {
                setSucceeded(false);
                setSelected(status);
              }}
              className="text-xs"
            >
              {t(ORDER_ACTION_LABEL[status])}
            </Button>
          ))}
        </div>
      )}

      <Dialog isOpen={selected !== null} onClose={() => setSelected(null)} title={t('ordersUi.action.confirmTitle')} maxWidth="sm">
        <div className="space-y-4 text-sm text-[var(--color-text)]">
          <p>
            {t('ordersUi.action.confirmQuestion', {
              number: order.orderNumber,
              status: selected ? t(ORDER_STATUS_LABEL[selected]) : '',
            })}
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
              {t('ordersUi.action.cancel')}
            </Button>
            <Button variant={selected === 'cancelled' ? 'danger' : 'primary'} size="sm" isLoading={updateStatus.isPending} onClick={() => void confirmChange()}>
              {t('ordersUi.action.confirm')}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
