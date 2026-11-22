import React from 'react';
import { StatCard as StatCardView, type StatCardProps as StatCardViewProps } from '@salepilot/ui';
import { useTranslation } from '@/shared/i18n';

export type {
  StatCardLayout,
  StatCardSurface,
  StatCardTone,
  StatCardValueSize,
  StatTrend,
  StatTrendDirection,
  StatTrendSentiment,
} from '@salepilot/ui';

export type StatCardProps = Omit<StatCardViewProps, 'loadingLabel'>;

/**
 * Tarjeta de estadística del panel (única tarjeta de cifra). La vista vive en packages/ui (compartida con apps/admin,
 * R10-CP-06); aquí se inyecta el texto de carga.
 */
export const StatCard: React.FC<StatCardProps> = (props) => {
  const { t } = useTranslation();
  return <StatCardView {...props} loadingLabel={t('common.loading')} />;
};
