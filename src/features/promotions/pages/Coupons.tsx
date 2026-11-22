/* eslint-disable i18next/no-literal-string -- parámetros y claves de contrato: identificadores, no texto visible. */
import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useRBAC } from '@/shared/entitlements';
import { ApiError, withRequestId } from '@/shared/api';
import { useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  LinkButton,
  ListToolbar,
  LoadingRegion,
  PageHeader,
  Skeleton,
} from '@/shared/ui';
import { RESPONSIVE_GRID, XL_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { COUPON_PARAMS, type Coupon } from '../api/promotions.constants';
import { useCouponsList, useUpdateCoupon } from '../api/usePromotions';
import { CouponCard } from '../components/CouponCard';
import { CouponFilters, couponStatusFilterFrom } from '../components/CouponFilters';
import { CouponTable } from '../components/CouponTable';
import { couponNewPath } from './promotions.paths';

const SKELETON_ROWS = 5;

/** Lista de cupones (patrón P1): tabla desde `xl` (6 columnas) y tarjetas debajo; una sola vista montada. */
export const Coupons: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const canWrite = useRBAC().checkPermission('manage_promotions').allowed;
  const isTableAvailable = useMediaQuery(XL_MEDIA_QUERY);
  const query = searchParams.get(COUPON_PARAMS.query) || undefined;
  const status = couponStatusFilterFrom(searchParams.get(COUPON_PARAMS.status));
  const hasFilters = Boolean(query) || status !== 'all';
  const { data, isLoading, isPlaceholderData, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useCouponsList({ q: query, status });
  const coupons = data?.pages.flatMap((page) => page.items) ?? [];
  const updateCoupon = useUpdateCoupon();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const clearFilters = () => setSearchParams(new URLSearchParams(), { replace: true });

  const toggle = async (coupon: Coupon) => {
    const next = coupon.status === 'active' ? 'paused' : 'active';
    setPendingId(coupon.id);
    setNotice('');
    setActionError('');
    try {
      await updateCoupon.mutateAsync({ id: coupon.id, changes: { status: next } });
      setNotice(t(next === 'paused' ? 'promotions.action.paused' : 'promotions.action.activated', { code: coupon.code }));
    } catch (toggleError) {
      setActionError(
        toggleError instanceof ApiError
          ? withRequestId(t('promotions.action.error'), toggleError, t('errors.requestId'))
          : t('promotions.action.error'),
      );
    } finally {
      setPendingId(null);
    }
  };

  const countLabel = t(coupons.length === 1 ? 'promotions.showing_one' : 'promotions.showing_other', { count: coupons.length });

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        title={t('promotions.title')}
        description={t('promotions.description')}
        badges={!canWrite && <Badge variant="warning">{t('promotions.readOnly')}</Badge>}
        actions={
          canWrite && (
            <LinkButton to={couponNewPath()} variant="primary" size="md" className="w-full sm:w-auto text-sm">
              <Icon name="Plus" size={16} />
              <span>{t('promotions.create.action')}</span>
            </LinkButton>
          )
        }
      />

      <CouponFilters />

      {!isError && <ListToolbar isLoading={isLoading} summary={countLabel} />}

      {notice && <AlertBanner variant="success" title={notice} onDismiss={() => setNotice('')} dismissLabel={t('common.close')} />}
      {actionError && <AlertBanner variant="danger" title={actionError} onDismiss={() => setActionError('')} dismissLabel={t('common.close')} />}

      {isLoading ? (
        <LoadingRegion key="coupons-loading">
          {isTableAvailable ? (
            <Card className="space-y-3 p-3 sm:p-4">
              {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <Skeleton key={index} className="h-12 w-full rounded-xl" />
              ))}
            </Card>
          ) : (
            <div className={RESPONSIVE_GRID.entity}>
              {Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <Skeleton key={index} className="h-40 w-full rounded-2xl" />
              ))}
            </div>
          )}
        </LoadingRegion>
      ) : isError ? (
        <ErrorState error={error} title={t('promotions.loadError')} message={t('promotions.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : coupons.length === 0 ? (
        hasFilters ? (
          <EmptyState
            headingLevel="h2"
            title={t('promotions.emptyFilteredTitle')}
            description={t('promotions.emptyFilteredDesc')}
            actionLabel={t('promotions.filters.clear')}
            actionIcon={<Icon name="FunnelX" size={14} />}
            onAction={clearFilters}
          />
        ) : (
          <EmptyState
            headingLevel="h2"
            title={t('promotions.emptyTitle')}
            description={t(canWrite ? 'promotions.emptyDesc' : 'promotions.emptyReadOnlyDesc')}
            {...(canWrite
              ? {
                  actionLabel: t('promotions.create.action'),
                  actionIcon: <Icon name="Plus" size={14} />,
                  onAction: () => navigate(couponNewPath()),
                }
              : {})}
          />
        )
      ) : (
        <div key="coupons-list" aria-busy={isPlaceholderData} className={`space-y-4 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
          {isTableAvailable ? (
            <CouponTable coupons={coupons} canWrite={canWrite} pendingId={pendingId} onToggle={(coupon) => void toggle(coupon)} />
          ) : (
            <ul className={RESPONSIVE_GRID.entity}>
              {coupons.map((coupon) => (
                <li key={coupon.id} className="min-w-0">
                  <CouponCard coupon={coupon} canWrite={canWrite} isPending={pendingId === coupon.id} onToggle={(item) => void toggle(item)} />
                </li>
              ))}
            </ul>
          )}

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
                <Icon name="ChevronDown" size={16} />
                <span>{t('promotions.loadMore')}</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
