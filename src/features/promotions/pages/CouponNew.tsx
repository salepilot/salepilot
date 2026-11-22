import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRBAC } from '@/shared/entitlements';
import { useTranslation } from '@/shared/i18n';
import { usePageTitle } from '@/shared/navigation';
import { Card, DetailHeader, DetailStateView, useToast } from '@/shared/ui';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useCreateCoupon } from '../api/usePromotions';
import { CouponForm } from '../components/CouponForm';
import { COUPONS_PATH, couponDetailPath } from './promotions.paths';

/** Alta de cupón como página propia (Page-level Master-Detail). */
export const CouponNew: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showSuccess } = useToast();
  const createCoupon = useCreateCoupon();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canWrite = useRBAC().checkPermission('manage_promotions').allowed;

  usePageTitle(t('promotions.form.createDocumentTitle', { app: t('common.appName') }));
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  if (!canWrite) {
    return (
      <DetailStateView
        state="forbidden"
        title={t('promotions.form.forbiddenTitle')}
        message={t('promotions.form.forbiddenDesc')}
        backFallback={COUPONS_PATH}
        backLabel={t('promotions.form.back')}
        headingRef={headingRef}
        className={PAGE_WIDTH_CLASSES.form}
      />
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={headingRef}
        title={t('promotions.form.createTitle')}
        backFallback={COUPONS_PATH}
        backLabel={t('promotions.form.back')}
        subtitle={t('promotions.form.createSubtitle')}
      />
      <Card className="p-5">
        <CouponForm
          mode="create"
          onSubmit={(body) => createCoupon.mutateAsync(body)}
          onSaved={(coupon) => {
            showSuccess(t('promotions.form.created'));
            navigate(couponDetailPath(coupon.id), { replace: true });
          }}
          onCancel={() => navigate(COUPONS_PATH)}
        />
      </Card>
    </div>
  );
};
