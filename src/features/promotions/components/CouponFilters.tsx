import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Icon, Select, FormField } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { useSearchDraft } from '@/shared/hooks';
import {
  COUPON_PARAMS,
  COUPON_STATUS_FILTERS,
  DEFAULT_COUPON_STATUS_FILTER,
  type CouponStatusFilter,
} from '../api/promotions.constants';

export const couponStatusFilterFrom = (value: string | null): CouponStatusFilter =>
  COUPON_STATUS_FILTERS.find((candidate) => candidate === value) ?? DEFAULT_COUPON_STATUS_FILTER;

/** Búsqueda (300 ms, `replace`) y estado en la dirección (`?q=`, `?status=`): se comparten y sobreviven a la recarga. */
export const CouponFilters: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentQ = searchParams.get(COUPON_PARAMS.query) ?? '';
  const status = couponStatusFilterFrom(searchParams.get(COUPON_PARAMS.status));

  const applyParam = (key: string, value: string) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const { draft, setDraft } = useSearchDraft(currentQ, (value) => applyParam(COUPON_PARAMS.query, value));

  return (
    <div className={RESPONSIVE_GRID.form}>
      <Input
        type="search"
        placeholder={t('promotions.filters.searchPlaceholder')}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        startIcon={<Icon name="Search" size={16} />}
        aria-label={t('promotions.filters.searchLabel')}
      />
      <FormField>
        <Select
          aria-label={t('promotions.filters.statusLabel')}
          value={status}
          onChange={(event) => applyParam(COUPON_PARAMS.status, event.target.value === DEFAULT_COUPON_STATUS_FILTER ? '' : event.target.value)}
        >
          {COUPON_STATUS_FILTERS.map((value) => (
            <option key={value} value={value}>
              {value === 'all' ? t('promotions.filters.all') : t(`promotions.status.${value}`)}
            </option>
          ))}
        </Select>
      </FormField>
    </div>
  );
};
