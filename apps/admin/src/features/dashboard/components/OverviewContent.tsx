import { EmptyState, Icon, RESPONSIVE_GRID } from '@salepilot/ui';
import { formatCalendarDate, formatNumber, formatPercent, t, toMetricNumber } from '@/shared/i18n';
import type { Overview } from '../api/overviewSchema';
import { DASHBOARD_VIEWS, type DashboardView } from '../lib/dashboard.constants';
import { ChartTable } from './ChartTable';
import { MetricCard } from './MetricCard';
import { TrendChart, type SeriesKey } from './TrendChart';

interface ChartSpec {
  key: SeriesKey;
  titleKey: 'dashboard.charts.activeUsers' | 'dashboard.charts.signups' | 'dashboard.charts.messages';
  stroke: string;
  fill: string;
  swatch: string;
}

const CHARTS: readonly ChartSpec[] = [
  { key: 'activeUsers', titleKey: 'dashboard.charts.activeUsers', stroke: 'stroke-[var(--chart-1)]', fill: 'fill-[var(--chart-1-soft)]', swatch: 'bg-[var(--chart-1)]' },
  { key: 'signups', titleKey: 'dashboard.charts.signups', stroke: 'stroke-[var(--chart-2)]', fill: 'fill-[var(--chart-2-soft)]', swatch: 'bg-[var(--chart-2)]' },
  { key: 'messages', titleKey: 'dashboard.charts.messages', stroke: 'stroke-[var(--chart-3)]', fill: 'fill-[var(--chart-3-soft)]', swatch: 'bg-[var(--chart-3)]' },
];

/** Resumen para lectores de pantalla: los totales de cada serie, ya que el dibujo va fuera del árbol accesible. */
const summaryOf = (overview: Overview, spec: ChartSpec): string => {
  const values = overview.series.map((point) => point[spec.key]);
  const max = Math.max(0, ...values);
  const min = Math.min(...values);
  const total = spec.key === 'activeUsers' ? overview.kpis.dailyActiveUsers : values.reduce((sum, value) => sum + value, 0);
  const maxPoint = overview.series.find((point) => point[spec.key] === max);
  return t('dashboard.charts.summary', {
    name: t(spec.titleKey),
    total: formatNumber(total),
    max: formatNumber(max),
    maxDate: formatCalendarDate(maxPoint?.date ?? '', { day: 'numeric', month: 'long' }),
    min: formatNumber(values.length === 0 ? 0 : min),
  });
};

/** KPIs (rejilla `metrics`) y gráficas o tabla del mismo `Overview`: una sola fuente para las tres vistas. */
export interface OverviewContentProps {
  overview: Overview;
  view: DashboardView;
  onViewChange: (view: DashboardView) => void;
  /** Acción del estado vacío: ampliar el rango. */
  onWiden: () => void;
}

const VIEW_ICONS = { chart: 'ChartLine', table: 'Table2' } as const;

export const OverviewContent = ({ overview, view, onViewChange, onWiden }: OverviewContentProps) => {
  const { kpis } = overview;
  const empty = isEmptyOverview(overview);
  return (
    <div className="flex flex-col gap-6">
      <section aria-label={t('dashboard.kpis.region')} className={RESPONSIVE_GRID.metrics}>
        <MetricCard label={t('dashboard.kpis.dailyActiveUsers')} metric={toMetricNumber(kpis.dailyActiveUsers)} hint={t('dashboard.kpiHints.dailyActiveUsers')} icon={<Icon name="Activity" size="sm" />} />
        <MetricCard label={t('dashboard.kpis.monthlyActiveUsers')} metric={toMetricNumber(kpis.monthlyActiveUsers)} hint={t('dashboard.kpiHints.monthlyActiveUsers')} icon={<Icon name="Users" size="sm" />} />
        <MetricCard label={t('dashboard.kpis.newSignups')} metric={toMetricNumber(kpis.newSignups)} hint={t('dashboard.kpiHints.newSignups')} icon={<Icon name="UserPlus" size="sm" />} />
        <MetricCard label={t('dashboard.kpis.retentionRate')} text={formatPercent(kpis.retentionRate)} hint={t('dashboard.kpiHints.retentionRate')} icon={<Icon name="Repeat" size="sm" />} />
        <MetricCard label={t('dashboard.kpis.activeTenants')} metric={toMetricNumber(kpis.activeTenants)} hint={t('dashboard.kpiHints.activeTenants')} icon={<Icon name="Store" size="sm" />} />
        <MetricCard label={t('dashboard.kpis.suspendedTenants')} metric={toMetricNumber(kpis.suspendedTenants)} hint={t('dashboard.kpiHints.suspendedTenants')} icon={<Icon name="Ban" size="sm" />} />
        <MetricCard label={t('dashboard.kpis.messages')} metric={toMetricNumber(kpis.usage.messages)} hint={t('dashboard.kpiHints.messages')} icon={<Icon name="MessageSquare" size="sm" />} />
        <MetricCard label={t('dashboard.kpis.orders')} metric={toMetricNumber(kpis.usage.orders)} hint={t('dashboard.kpiHints.orders')} icon={<Icon name="ShoppingBag" size="sm" />} />
      </section>

      <section aria-labelledby="dashboard-charts-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="dashboard-charts-title" className="text-lg font-semibold text-[var(--color-text)]">
            {t('dashboard.charts.title')}
          </h2>
          {empty ? null : (
            <div role="group" aria-label={t('dashboard.charts.viewLabel')} className="inline-flex rounded-xl border border-[var(--color-border)] p-0.5">
              {DASHBOARD_VIEWS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => onViewChange(option)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-[0.6rem] px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-primary)] ${
                    view === option ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]' : 'text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
                  }`}
                >
                  <Icon name={VIEW_ICONS[option]} size="sm" />
                  {t(`dashboard.charts.${option}`)}
                </button>
              ))}
            </div>
          )}
        </div>
        {empty ? (
          <EmptyState
            title={t('dashboard.empty.title')}
            description={t('dashboard.empty.body', { from: formatCalendarDate(overview.range.from, { day: 'numeric', month: 'long', year: 'numeric' }), to: formatCalendarDate(overview.range.to, { day: 'numeric', month: 'long', year: 'numeric' }) })}
            icon={<Icon name="ChartLine" size="lg" />}
            actionLabel={t('dashboard.empty.action')}
            actionIcon={<Icon name="Calendar" size="sm" />}
            onAction={onWiden}
          />
        ) : (
          <>
            <ul className="sr-only">
              {CHARTS.map((spec) => (
                <li key={spec.key}>{summaryOf(overview, spec)}</li>
              ))}
            </ul>
            {view === 'table' ? (
              <ChartTable overview={overview} />
            ) : (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {CHARTS.map((spec) => (
                  <TrendChart key={spec.key} title={t(spec.titleKey)} seriesKey={spec.key} points={overview.series} strokeClass={spec.stroke} fillClass={spec.fill} swatchClass={spec.swatch} />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};

/** `true` si el rango no tiene ninguna actividad (todo en 0): se distingue de un error. */
export const isEmptyOverview = (overview: Overview): boolean =>
  overview.kpis.newSignups === 0 &&
  overview.kpis.usage.messages === 0 &&
  overview.kpis.usage.orders === 0 &&
  overview.kpis.monthlyActiveUsers === 0 &&
  overview.series.every((point) => point.activeUsers === 0);
