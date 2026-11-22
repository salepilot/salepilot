import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { Coupon } from '../api/promotions.constants';
import { couponDetailPath } from '../api/promotions.constants';
import { formatCouponDiscount, useCouponFormat } from '../api/useCouponFormat';
import { CouponStatusBadge } from './CouponStatusBadge';
import { CouponToggleButton } from './CouponToggleButton';

interface CouponCardProps {
  coupon: Coupon;
  canWrite: boolean;
  isPending: boolean;
  onToggle: (coupon: Coupon) => void;
}

const CODE_LINK_CLASSES =
  'font-semibold text-[var(--color-text)] text-sm break-words underline-offset-2 hover:text-[var(--color-primary)] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)]';

export const CouponCard: React.FC<CouponCardProps> = ({ coupon, canWrite, isPending, onToggle }) => {
  const { t } = useTranslation();
  const { uses, validity } = useCouponFormat();
  return (
    <Card className="flex h-full min-w-0 flex-col justify-between gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="m-0">
            <Link to={couponDetailPath(coupon.id)} className={CODE_LINK_CLASSES}>
              {coupon.code}
            </Link>
          </h2>
          <span className="block break-words text-xs text-[var(--color-text-muted)]">{coupon.name}</span>
        </div>
        <CouponStatusBadge status={coupon.status} />
      </div>

      <dl className="space-y-2 text-xs">
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">{t('promotions.card.discount')}</dt>
          <dd className="text-[var(--color-text)]">{formatCouponDiscount(coupon)}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">{t('promotions.card.uses')}</dt>
          <dd className="text-[var(--color-text)]">{uses(coupon)}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--color-text-muted)]">{t('promotions.card.validity')}</dt>
          <dd className="break-words text-[var(--color-text)]">{validity(coupon)}</dd>
        </div>
      </dl>

      {canWrite && (coupon.status === 'active' || coupon.status === 'paused') && (
        <div className="flex justify-end">
          <CouponToggleButton coupon={coupon} isPending={isPending} onToggle={() => onToggle(coupon)} />
        </div>
      )}
    </Card>
  );
};
