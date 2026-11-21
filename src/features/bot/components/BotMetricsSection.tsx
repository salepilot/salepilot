import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorState, Icon, SectionHeader, SegmentedControl, StatCard, type SegmentedOption } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { formatDuration, formatPercent, toMetricNumber, useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { panelPath } from '@/shared/navigation';
import { useBotMetrics, type BotMetricsRange } from '../api';

const RANGE_PARAM = 'range';
const DEFAULT_RANGE: BotMetricsRange = '7d';
const RANGES: readonly BotMetricsRange[] = ['7d', '30d', '90d'];
const RANGE_LABELS: Record<BotMetricsRange, TranslationKey> = {
  '7d': 'botOverview.metrics.range7d',
  '30d': 'botOverview.metrics.range30d',
  '90d': 'botOverview.metrics.range90d',
};

const parseRange = (value: string | null): BotMetricsRange => RANGES.find((range) => range === value) ?? DEFAULT_RANGE;

/** Desempeño del bot en un periodo; el periodo vive en la dirección (`?range=`). */
export const BotMetricsSection: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const range = parseRange(searchParams.get(RANGE_PARAM));
  const metrics = useBotMetrics(range);

  const options: SegmentedOption<BotMetricsRange>[] = RANGES.map((value) => ({ value, label: t(RANGE_LABELS[value]) }));
  const changeRange = (next: BotMetricsRange) =>
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        params.set(RANGE_PARAM, next);
        return params;
      },
      { replace: true },
    );

  let body: React.ReactNode;
  if (metrics.isLoading) {
    body = (
      <div className={RESPONSIVE_GRID.metrics} aria-hidden="true">
        <StatCard label="" isLoading />
        <StatCard label="" isLoading />
        <StatCard label="" isLoading />
        <StatCard label="" isLoading />
      </div>
    );
  } else if (metrics.isError || !metrics.data) {
    body = (
      <ErrorState
        title={t('botOverview.metrics.loadError')}
        message={t('botOverview.metrics.loadErrorMessage')}
        error={metrics.error}
        onRetry={() => void metrics.refetch()}
      />
    );
  } else if (metrics.data.conversationsHandled === 0) {
    body = (
      <EmptyState
        title={t('botOverview.metrics.emptyTitle')}
        description={t('botOverview.metrics.emptyDescription')}
        actionLabel={t('botOverview.metrics.emptyAction')}
        actionIcon={<Icon name="MessageSquare" size={14} />}
        onAction={() => navigate(panelPath.conversations())}
      />
    );
  } else {
    const { conversationsHandled, handoffs, resolutionRate, avgResponseSeconds } = metrics.data;
    body = (
      <div className={`${RESPONSIVE_GRID.metrics} transition-opacity ${metrics.isPlaceholderData ? 'opacity-60' : ''}`} aria-busy={metrics.isPlaceholderData}>
        <StatCard label={t('botOverview.metrics.handled')} metric={toMetricNumber(conversationsHandled)} icon={<Icon name="MessagesSquare" size={18} />} />
        <StatCard label={t('botOverview.metrics.handoffs')} metric={toMetricNumber(handoffs)} icon={<Icon name="Headset" size={18} />} />
        <StatCard label={t('botOverview.metrics.resolution')} value={formatPercent(resolutionRate)} icon={<Icon name="CircleCheck" size={18} />} />
        <StatCard label={t('botOverview.metrics.avgResponse')} value={formatDuration(avgResponseSeconds)} icon={<Icon name="Timer" size={18} />} />
      </div>
    );
  }

  return (
    <section aria-labelledby="bot-metrics" className="space-y-3">
      <SectionHeader
        id="bot-metrics"
        title={t('botOverview.metrics.title')}
        description={t('botOverview.metrics.description')}
        actions={<SegmentedControl options={options} value={range} onChange={changeRange} label={t('botOverview.metrics.rangeLabel')} />}
      />
      {body}
    </section>
  );
};
