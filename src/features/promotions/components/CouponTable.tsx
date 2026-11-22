import React from 'react';
import { Link } from 'react-router-dom';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, SortableTableHead } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useTableSort } from '@/shared/hooks';
import type { Coupon } from '../api/promotions.constants';
import { couponDetailPath } from '../api/promotions.constants';
import { formatCouponDiscount, useCouponFormat } from '../api/useCouponFormat';
import { CouponStatusBadge } from './CouponStatusBadge';
import { CouponToggleButton } from './CouponToggleButton';

interface CouponTableProps {
  coupons: Coupon[];
  /** Solo quien puede escribir ve la acción por fila. */
  canWrite: boolean;
  pendingId: string | null;
  onToggle: (coupon: Coupon) => void;
}

const CODE_LINK_CLASSES =
  'font-semibold text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

/** Claves de orden (identificadores, no texto visible). */
const SORT_KEYS = { code: 'code', uses: 'uses', status: 'status' } as const;

export const CouponTable: React.FC<CouponTableProps> = ({ coupons, canWrite, pendingId, onToggle }) => {
  const { t } = useTranslation();
  const { uses, validity } = useCouponFormat();
  const { toggleSort, ariaSort, sortRows } = useTableSort();
  const rows = sortRows(coupons, {
    [SORT_KEYS.code]: (coupon) => coupon.code,
    [SORT_KEYS.uses]: (coupon) => coupon.redemptionsCount,
    [SORT_KEYS.status]: (coupon) => coupon.status,
  });

  return (
    <Table density="compact">
      <TableHeader>
        <TableRow>
          <SortableTableHead sort={ariaSort(SORT_KEYS.code)} onToggle={() => toggleSort(SORT_KEYS.code)}>
            {t('promotions.table.code')}
          </SortableTableHead>
          <TableHead>{t('promotions.table.discount')}</TableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.uses)} onToggle={() => toggleSort(SORT_KEYS.uses)}>
            {t('promotions.table.uses')}
          </SortableTableHead>
          <TableHead>{t('promotions.table.validity')}</TableHead>
          <SortableTableHead sort={ariaSort(SORT_KEYS.status)} onToggle={() => toggleSort(SORT_KEYS.status)}>
            {t('promotions.table.status')}
          </SortableTableHead>
          {canWrite && <TableHead className="text-right">{t('promotions.table.actions')}</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((coupon) => (
          <TableRow key={coupon.id}>
            <TableCell className="min-w-40">
              <Link to={couponDetailPath(coupon.id)} className={CODE_LINK_CLASSES}>
                {coupon.code}
              </Link>
              <span className="block break-words text-xs text-[var(--color-text-muted)]">{coupon.name}</span>
            </TableCell>
            <TableCell className="whitespace-nowrap">{formatCouponDiscount(coupon)}</TableCell>
            <TableCell className="whitespace-nowrap">{uses(coupon)}</TableCell>
            <TableCell>{validity(coupon)}</TableCell>
            <TableCell>
              <CouponStatusBadge status={coupon.status} />
            </TableCell>
            {canWrite && (
              <TableCell className="text-right">
                <div className="flex items-center justify-end">
                  <CouponToggleButton coupon={coupon} isPending={pendingId === coupon.id} onToggle={() => onToggle(coupon)} />
                </div>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
