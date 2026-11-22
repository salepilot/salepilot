import React from 'react';
import { Badge } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { CouponStatus } from '../api/promotions.constants';

const STATUS_LABEL: Record<CouponStatus, TranslationKey> = {
  active: 'promotions.status.active',
  paused: 'promotions.status.paused',
  expired: 'promotions.status.expired',
  exhausted: 'promotions.status.exhausted',
};

const STATUS_VARIANT: Record<CouponStatus, 'success' | 'warning' | 'neutral'> = {
  active: 'success',
  paused: 'warning',
  expired: 'neutral',
  exhausted: 'neutral',
};

export const CouponStatusBadge: React.FC<{ status: CouponStatus }> = ({ status }) => {
  const { t } = useTranslation();
  return <Badge variant={STATUS_VARIANT[status]}>{t(STATUS_LABEL[status])}</Badge>;
};
