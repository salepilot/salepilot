import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Select, Button } from '@/shared/ui';
import { Search, FilterX } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { ORDER_PARAMS, ORDER_STATUSES, PAYMENT_STATUSES } from '../api/orders.constants';
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '../api/orderLabels.constants';

export const OrderFilters: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  const setFilter = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    newParams.delete(ORDER_PARAMS.cursor); // al cambiar un filtro se reinicia la paginación
    setSearchParams(newParams);
  };

  const currentQ = searchParams.get(ORDER_PARAMS.query) ?? '';
  const currentStatus = searchParams.get(ORDER_PARAMS.status) ?? '';
  const currentPaymentStatus = searchParams.get(ORDER_PARAMS.paymentStatus) ?? '';
  const hasActiveFilters = Boolean(currentQ || currentStatus || currentPaymentStatus);

  const statusOptions = [
    { label: t('ordersUi.filters.allStatuses'), value: '' },
    ...ORDER_STATUSES.map((status) => ({ label: t(ORDER_STATUS_LABEL[status]), value: status })),
  ];
  const paymentOptions = [
    { label: t('ordersUi.filters.allPayments'), value: '' },
    ...PAYMENT_STATUSES.map((status) => ({ label: t(PAYMENT_STATUS_LABEL[status]), value: status })),
  ];

  return (
    <div className="bg-[var(--color-surface)] p-4 rounded-2xl border border-[var(--color-border)] space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative">
          <Input
            type="search"
            placeholder={t('ordersUi.filters.searchPlaceholder')}
            value={currentQ}
            onChange={(e) => setFilter(ORDER_PARAMS.query, e.target.value)}
            className="w-full pl-9"
            aria-label={t('ordersUi.filters.searchLabel')}
          />
          <Search aria-hidden="true" size={16} className="absolute left-3 top-3.5 text-[var(--color-text-subtle)] pointer-events-none" />
        </div>

        <Select
          value={currentStatus}
          onChange={(e) => setFilter(ORDER_PARAMS.status, e.target.value)}
          aria-label={t('ordersUi.filters.statusLabel')}
          options={statusOptions}
        />

        <Select
          value={currentPaymentStatus}
          onChange={(e) => setFilter(ORDER_PARAMS.paymentStatus, e.target.value)}
          aria-label={t('ordersUi.filters.paymentLabel')}
          options={paymentOptions}
        />
      </div>

      {hasActiveFilters && (
        <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
          <Button variant="ghost" size="sm" onClick={() => setSearchParams(new URLSearchParams())} className="text-xs flex items-center gap-1">
            <FilterX aria-hidden="true" size={14} />
            <span>{t('ordersUi.filters.clear')}</span>
          </Button>
        </div>
      )}
    </div>
  );
};
