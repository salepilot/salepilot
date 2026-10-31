import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useSearchParams } from 'react-router-dom';
import { Card, Skeleton, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Icon, IconButton } from '@/shared/ui';
import { useTranslation, formatCurrencyCOP, formatDate } from '@/shared/i18n';
import { GRID_DASH, CHART_COLORS, CHART_GRADIENT_IDS, CHART_VIEW_PARAM, CHART_VIEWS, parseChartView } from './chart.constants';
import { ChartTooltip } from './ChartTooltip';

interface DailyData {
  date: string;
  conversations: number;
  sales: number;
  revenueCop: number;
}

interface SalesChartProps {
  data: DailyData[];
  isLoading?: boolean;
}

const formatAxisDate = (value: string): string =>
  formatDate(new Date(`${value}T12:00:00`), { dateStyle: undefined, day: '2-digit', month: '2-digit' });

export const SalesChart = ({ data, isLoading }: SalesChartProps) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = parseChartView(searchParams.get(CHART_VIEW_PARAM));
  const totalConversations = data.reduce((sum, day) => sum + day.conversations, 0);
  const totalSales = data.reduce((sum, day) => sum + day.sales, 0);
  const totalRevenue = data.reduce((sum, day) => sum + day.revenueCop, 0);

  /** La vista (gráfica o tabla) vive en la dirección: compartible y sin almacenamiento. */
  const setView = (next: (typeof CHART_VIEWS)[number]) =>
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (next === 'chart') params.delete(CHART_VIEW_PARAM);
        else params.set(CHART_VIEW_PARAM, next);
        return params;
      },
      { replace: true },
    );

  if (isLoading) {
    return (
      <Card className="p-6 min-h-96" aria-hidden="true">
        <Skeleton className="h-6 w-48 mb-8" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </Card>
    );
  }

  return (
    <Card className="p-4 sm:p-6 flex flex-col h-full overflow-hidden">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h2 className="font-bold text-[var(--color-text)] text-base sm:text-lg">{t('dashboard.chart.performanceTitle')}</h2>
          <p className="text-xs text-[var(--color-text-muted)]">{t('dashboard.chart.dailySummary')}</p>
        </div>

        <div role="group" aria-label={t('dashboard.chart.performanceTitle')} className="flex items-center gap-2 bg-[var(--color-surface-subtle)] p-1 rounded-lg border border-[var(--color-border-subtle)]">
          <IconButton variant={view === 'chart' ? 'primary' : 'ghost'} aria-pressed={view === 'chart'} onClick={() => setView('chart')} aria-label={t('dashboard.chart.toggleChart')} title={t('dashboard.chart.toggleChart')}>
            <Icon name="ChartBar" size={16} />
          </IconButton>
          <IconButton variant={view === 'table' ? 'primary' : 'ghost'} aria-pressed={view === 'table'} onClick={() => setView('table')} aria-label={t('dashboard.chart.toggleTable')} title={t('dashboard.chart.toggleTable')}>
            <Icon name="Table" size={16} />
          </IconButton>
        </div>
      </div>

      {data.length === 0 ? (
        <p role="status" className="py-12 text-center text-sm text-[var(--color-text-muted)]">
          {t('dashboard.chart.noData')}
        </p>
      ) : view === 'chart' ? (
        <>
          <p className="sr-only">
            {t('dashboard.chart.summary', {
              days: data.length,
              conversations: totalConversations,
              sales: totalSales,
              revenue: formatCurrencyCOP(totalRevenue),
            })}
          </p>
          <div aria-hidden="true" className="flex-1 min-h-72">
            <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id={CHART_GRADIENT_IDS.sales} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS.sales} stopOpacity={0.15} />
                  <stop offset="95%" stopColor={CHART_COLORS.sales} stopOpacity={0} />
                </linearGradient>
                <linearGradient id={CHART_GRADIENT_IDS.conversations} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS.conversations} stopOpacity={0.15} />
                  <stop offset="95%" stopColor={CHART_COLORS.conversations} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray={GRID_DASH} stroke={CHART_COLORS.grid} vertical={false} />
              <XAxis dataKey="date" stroke={CHART_COLORS.axis} fontSize={11} tickLine={false} axisLine={false} tickFormatter={formatAxisDate} />
              <YAxis stroke={CHART_COLORS.axis} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="circle" />
              <Area name={t('dashboard.chart.sales')} type="monotone" dataKey="sales" stroke={CHART_COLORS.sales} fillOpacity={1} fill={`url(#${CHART_GRADIENT_IDS.sales})`} strokeWidth={2} />
              <Area name={t('dashboard.chart.conversations')} type="monotone" dataKey="conversations" stroke={CHART_COLORS.conversations} fillOpacity={1} fill={`url(#${CHART_GRADIENT_IDS.conversations})`} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
          </div>
        </>
      ) : (
        <div className="overflow-auto scrollbar-thin max-h-80">
          <Table bare>
            <TableHeader>
              <TableRow>
                <TableHead>{t('dashboard.chart.date')}</TableHead>
                <TableHead className="text-right">{t('dashboard.chart.sales')}</TableHead>
                <TableHead className="text-right">{t('dashboard.chart.conversations')}</TableHead>
                <TableHead className="text-right">{t('dashboard.chart.revenue')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...data].reverse().map((day) => (
                <TableRow key={day.date}>
                  <TableCell className="font-medium">{formatDate(new Date(`${day.date}T12:00:00`))}</TableCell>
                  <TableCell className="text-right">{day.sales}</TableCell>
                  <TableCell className="text-right">{day.conversations}</TableCell>
                  <TableCell className="text-right font-bold">{formatCurrencyCOP(day.revenueCop)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
};
