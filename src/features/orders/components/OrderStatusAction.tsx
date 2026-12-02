import React, { useState } from 'react';
import { Button, Dialog, Icon, type IconName } from '@/shared/ui';
import { ApiError } from '@/shared/api';
import { useSession } from '@/shared/session';
import { useSubscriptionRestriction } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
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

/** Icono de cada transición: la acción se reconoce antes de leer el texto. */
const ACTION_ICON: Record<OrderStatus, IconName> = {
  pending_confirmation: 'Clock',
  confirmed: 'CircleCheck',
  preparing: 'Package',
  shipped: 'Truck',
  delivered: 'PackageCheck',
  cancelled: 'CircleX',
  returned: 'RotateCcw',
};

export const OrderStatusAction: React.FC<OrderStatusActionProps> = ({ order, onRefreshNeeded }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const updateStatus = useUpdateOrderStatus();
  // Con el plan vencido el servidor solo admite cancelar (confirmar, preparar y despachar dan 402): la guía muestra solo eso.
  const isPlanExpired = useSubscriptionRestriction();

  const [selected, setSelected] = useState<OrderStatus | null>(null);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  if (!can(user?.role, 'orders:write')) {
    return <span className="text-xs text-[var(--color-text-muted)] italic">{t('ordersUi.action.restricted')}</span>;
  }

  const isOwnerOrAdmin = user?.role === 'owner' || user?.role === 'admin';
  const options = ORDER_TRANSITIONS[order.orderStatus].filter(
    (status) => (isOwnerOrAdmin || !OWNER_ADMIN_ONLY_STATUSES.includes(status)) && (!isPlanExpired || status === 'cancelled'),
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
          <Icon name="CircleCheck" size={16} />
          <span>{t('ordersUi.action.success')}</span>
        </div>
      )}

      {errorKey && (
        <div role="alert" className="p-3 bg-[var(--color-warning-bg)] border border-[var(--color-warning)] text-[var(--color-warning-text)] text-xs rounded-xl flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <Icon name="TriangleAlert" size={16} className="shrink-0 mt-0.5" />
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
              <Icon name="RefreshCw" size={14} />
              <span>{t('ordersUi.action.reload')}</span>
            </Button>
          )}
        </div>
      )}

      {isPlanExpired && (
        <p className="text-xs text-[var(--color-text-muted)]">{t('ordersUi.action.planExpiredNote')}</p>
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
              <Icon name={ACTION_ICON[status]} size={14} />
              <span>{t(ORDER_ACTION_LABEL[status])}</span>
            </Button>
          ))}
        </div>
      )}

      <Dialog isOpen={selected !== null} onClose={() => setSelected(null)} title={t('ordersUi.action.confirmTitle')} maxWidth="sm" dismissible={false}>
        <div className="space-y-4 text-sm text-[var(--color-text)]">
          <p>
            {t('ordersUi.action.confirmQuestion', {
              number: order.orderNumber,
              status: selected ? t(ORDER_STATUS_LABEL[selected]) : '',
            })}
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
            <Button variant="outline" onClick={() => setSelected(null)}>
              <Icon name="X" size={14} />
              <span>{t('ordersUi.action.cancel')}</span>
            </Button>
            <Button variant={selected === 'cancelled' ? 'danger' : 'primary'} isLoading={updateStatus.isPending} onClick={() => void confirmChange()}>
              <Icon name={selected ? ACTION_ICON[selected] : 'CircleCheck'} size={14} />
              <span>{t('ordersUi.action.confirm')}</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
