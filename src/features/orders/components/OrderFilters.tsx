import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Select, Button, FilterSheet, Icon, type FilterSheetChip } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useMediaQuery, useSearchDraft } from '@/shared/hooks';
import { ORDER_PARAMS, ORDER_STATUSES, PAYMENT_STATUSES } from '../api/orders.constants';
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '../api/orderLabels.constants';
import { DESKTOP_FILTERS_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

export const OrderFilters: React.FC = () => {
  const { t } = useTranslation();
  const isDesktop = useMediaQuery(DESKTOP_FILTERS_MEDIA_QUERY);
  const [searchParams, setSearchParams] = useSearchParams();
  const currentQ = searchParams.get(ORDER_PARAMS.query) ?? '';
  const currentStatus = searchParams.get(ORDER_PARAMS.status) ?? '';
  const currentPaymentStatus = searchParams.get(ORDER_PARAMS.paymentStatus) ?? '';
  const hasActiveFilters = Boolean(currentQ || currentStatus || currentPaymentStatus);

  const updateParams = (mutate: (next: URLSearchParams) => void) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        mutate(next);
        next.delete(ORDER_PARAMS.cursor); // al cambiar un filtro se reinicia la paginación
        return next;
      },
      { replace: true },
    );
  };

  const { draft, setDraft, reset } = useSearchDraft(currentQ, (value) =>
    updateParams((next) => {
      if (value) next.set(ORDER_PARAMS.query, value);
      else next.delete(ORDER_PARAMS.query);
    }),
  );

  const setFilter = (key: string, value: string) => {
    updateParams((next) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
  };

  const clearFilters = () => {
    reset();
    updateParams((next) => {
      next.delete(ORDER_PARAMS.status);
      next.delete(ORDER_PARAMS.paymentStatus);
      next.delete(ORDER_PARAMS.query);
    });
  };

  const statusOptions = [
    { label: t('ordersUi.filters.allStatuses'), value: '' },
    ...ORDER_STATUSES.map((status) => ({ label: t(ORDER_STATUS_LABEL[status]), value: status })),
  ];
  const paymentOptions = [
    { label: t('ordersUi.filters.allPayments'), value: '' },
    ...PAYMENT_STATUSES.map((status) => ({ label: t(PAYMENT_STATUS_LABEL[status]), value: status })),
  ];

  const searchInput = (
    <Input
      type="search"
      placeholder={t('ordersUi.filters.searchPlaceholder')}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      startIcon={<Icon name="Search" size={16} />}
      aria-label={t('ordersUi.filters.searchLabel')}
      className="text-sm"
    />
  );

  const statusSelect = (
    <Select
      value={currentStatus}
      onChange={(event) => setFilter(ORDER_PARAMS.status, event.target.value)}
      aria-label={t('ordersUi.filters.statusLabel')}
      options={statusOptions}
      className="text-sm"
    />
  );

  const paymentSelect = (
    <Select
      value={currentPaymentStatus}
      onChange={(event) => setFilter(ORDER_PARAMS.paymentStatus, event.target.value)}
      aria-label={t('ordersUi.filters.paymentLabel')}
      options={paymentOptions}
      className="text-sm"
    />
  );

  if (!isDesktop) {
    const chips: FilterSheetChip[] = [];
    if (currentStatus) {
      chips.push({
        key: ORDER_PARAMS.status,
        label: statusOptions.find((option) => option.value === currentStatus)?.label ?? currentStatus,
        onRemove: () => setFilter(ORDER_PARAMS.status, ''),
      });
    }
    if (currentPaymentStatus) {
      chips.push({
        key: ORDER_PARAMS.paymentStatus,
        label: paymentOptions.find((option) => option.value === currentPaymentStatus)?.label ?? currentPaymentStatus,
        onRemove: () => setFilter(ORDER_PARAMS.paymentStatus, ''),
      });
    }
    return (
      <FilterSheet title={t('ordersUi.filters.title')} search={searchInput} chips={chips} onClear={clearFilters}>
        {statusSelect}
        {paymentSelect}
      </FilterSheet>
    );
  }

  return (
    <div className="space-y-3">
      <div className={RESPONSIVE_GRID.filters}>
        <div className="sm:col-span-2 lg:col-span-2">{searchInput}</div>
        {statusSelect}
        {paymentSelect}
      </div>

      {hasActiveFilters && (
        <div className="flex justify-end">
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs flex items-center gap-1">
            <Icon name="FunnelX" size={14} />
            <span>{t('ordersUi.filters.clear')}</span>
          </Button>
        </div>
      )}
    </div>
  );
};
