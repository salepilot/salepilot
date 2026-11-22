import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError, withRequestId } from '@/shared/api';
import { useRBAC } from '@/shared/entitlements';
import { formatDate, useTranslation } from '@/shared/i18n';
import { usePageTitle } from '@/shared/navigation';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  DetailHeader,
  DetailStateView,
  Icon,
  LoadingRegion,
  Skeleton,
  classifyDetailState,
  useToast,
} from '@/shared/ui';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useCoupon, useUpdateCoupon } from '../api/usePromotions';
import { formatCouponDiscount, useCouponFormat } from '../api/useCouponFormat';
import { CouponForm } from '../components/CouponForm';
import { CouponStatusBadge } from '../components/CouponStatusBadge';
import { COUPONS_PATH } from './promotions.paths';

/** Ficha y edición del cupón: resumen de usos, condiciones editables y pausa o activación. */
export const CouponDetail: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showSuccess } = useToast();
  const couponQuery = useCoupon(id);
  const updateCoupon = useUpdateCoupon();
  const { uses, minimum } = useCouponFormat();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canWrite = useRBAC().checkPermission('manage_promotions').allowed;
  const [statusError, setStatusError] = useState('');
  const coupon = couponQuery.data;

  useEffect(() => {
    if (coupon) headingRef.current?.focus({ preventScroll: true });
    // El foco va al título una vez al cargar la ficha, no en cada cambio de datos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(coupon)]);

  usePageTitle(coupon ? t('promotions.detail.documentTitle', { code: coupon.code, app: t('common.appName') }) : null);

  if (couponQuery.isLoading) {
    return (
      <LoadingRegion className={`${PAGE_WIDTH_CLASSES.detail} space-y-6`}>
        <DetailHeader isLoading title="" backFallback={COUPONS_PATH} backLabel={t('promotions.form.back')} />
        <div className={RESPONSIVE_GRID.split}>
          <Skeleton className="h-64 w-full rounded-2xl lg:col-span-2" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </LoadingRegion>
    );
  }

  if (couponQuery.error || !coupon) {
    const state = classifyDetailState(couponQuery.error, Boolean(coupon));
    const isNotFound = state === 'notFound';
    return (
      <DetailStateView
        state={state}
        title={t(isNotFound ? 'promotions.detail.notFound' : 'promotions.detail.loadError')}
        message={t(isNotFound ? 'promotions.detail.notFoundDesc' : 'promotions.detail.loadErrorDesc')}
        backFallback={COUPONS_PATH}
        backLabel={t('promotions.form.back')}
        headingRef={headingRef}
        error={couponQuery.error}
        onRetry={() => void couponQuery.refetch()}
        className={PAGE_WIDTH_CLASSES.form}
      />
    );
  }

  const canToggle = canWrite && (coupon.status === 'active' || coupon.status === 'paused');
  const isActive = coupon.status === 'active';
  const statusNote =
    coupon.status === 'paused'
      ? t('promotions.detail.pausedNote')
      : coupon.status === 'expired'
        ? t('promotions.detail.expiredNote')
        : coupon.status === 'exhausted'
          ? t('promotions.detail.exhaustedNote')
          : '';

  const toggleStatus = async () => {
    setStatusError('');
    try {
      await updateCoupon.mutateAsync({ id: coupon.id, changes: { status: isActive ? 'paused' : 'active' } });
      showSuccess(t(isActive ? 'promotions.detail.pauseDone' : 'promotions.detail.activateDone'));
    } catch (error) {
      setStatusError(
        error instanceof ApiError
          ? withRequestId(t('promotions.detail.statusError'), error, t('errors.requestId'))
          : t('promotions.detail.statusError'),
      );
    }
  };

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={headingRef}
        title={coupon.code}
        backFallback={COUPONS_PATH}
        backLabel={t('promotions.form.back')}
        badges={
          <>
            <CouponStatusBadge status={coupon.status} />
            {!canWrite && <Badge variant="warning">{t('promotions.readOnly')}</Badge>}
          </>
        }
        subtitle={t('promotions.detail.subtitle', { discount: formatCouponDiscount(coupon), date: formatDate(coupon.createdAt) })}
        actions={
          canToggle && (
            <Button variant="primary" size="md" onClick={() => void toggleStatus()} isLoading={updateCoupon.isPending} className="text-sm">
              <Icon name={isActive ? 'Pause' : 'Play'} size={16} />
              <span>{t(isActive ? 'promotions.detail.pause' : 'promotions.detail.activate')}</span>
            </Button>
          )
        }
      />

      {statusError && <AlertBanner variant="danger" title={statusError} onDismiss={() => setStatusError('')} dismissLabel={t('common.close')} />}
      {statusNote && <AlertBanner variant="info" title={statusNote} />}
      {!canWrite && <AlertBanner variant="info" title={t('promotions.detail.readOnlyNote')} />}

      <div className={RESPONSIVE_GRID.split}>
        <Card className="space-y-4 p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-[var(--color-text)]">{t('promotions.detail.editTitle')}</h2>
          <p className="text-sm text-[var(--color-text-muted)]">{t('promotions.detail.fixedNote')}</p>
          <CouponForm
            mode="edit"
            coupon={coupon}
            disabled={!canWrite}
            onSubmit={(changes) => updateCoupon.mutateAsync({ id: coupon.id, changes })}
            onSaved={() => showSuccess(t('promotions.form.saved'))}
            onCancel={() => navigate(COUPONS_PATH)}
          />
        </Card>

        <Card className="min-w-0 space-y-3 p-5">
          <h2 className="text-base font-semibold text-[var(--color-text)]">{t('promotions.detail.usageTitle')}</h2>
          <p className="text-2xl font-bold text-[var(--color-text)]" aria-label={t('promotions.detail.usageProgress')}>
            {uses(coupon)}
          </p>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">{t('promotions.detail.discountLabel')}</dt>
              <dd>{formatCouponDiscount(coupon)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">{t('promotions.detail.kindLabel')}</dt>
              <dd>{t(`promotions.kind.${coupon.kind}`)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-[var(--color-text-muted)]">{t('promotions.form.minSubtotal')}</dt>
              <dd>{minimum(coupon)}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
};
