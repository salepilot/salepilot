import { useState } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import { Card, Button, Table } from '@/shared/ui';
import { ChartBar, Table as TableIcon } from 'lucide-react';
import { useTranslation, formatCurrencyCOP } from '@/shared/i18n';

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

export const SalesChart = ({ data, isLoading }: SalesChartProps) => {
  const { t } = useTranslation();
  const [view, setView] = useState<'chart' | 'table'>('chart');

  if (isLoading) {
    return (
      <Card className="p-6 h-[400px] animate-pulse">
        <div className="h-6 w-48 bg-[var(--color-border)] rounded mb-8" />
        <div className="h-full w-full bg-[var(--color-border)] rounded-xl" />
      </Card>
    );
  }

  const chartColors = {
    sales: '#6366f1', // Indigo 500
    conversations: '#10b981', // Emerald 500 (Colorblind safe combination)
  };

  return (
    <Card className="p-4 sm:p-6 flex flex-col h-full overflow-hidden">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h3 className="font-bold text-[var(--color-text)] text-base sm:text-lg">
            {t('dashboard.chart.performanceTitle')}
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">{t('dashboard.chart.dailySummary')}</p>
        </div>
        
        <div className="flex items-center gap-2 bg-[var(--color-surface-subtle)] p-1 rounded-lg border border-[var(--color-border-subtle)]">
          <Button
            variant={view === 'chart' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setView('chart')}
            className="h-8 px-2.5"
            aria-label={t('dashboard.chart.toggleChart')}
          >
            <ChartBar size={16} />
          </Button>
          <Button
            variant={view === 'table' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setView('table')}
            className="h-8 px-2.5"
            aria-label={t('dashboard.chart.toggleTable')}
          >
            <TableIcon size={16} />
          </Button>
        </div>
      </div>

      <div className="flex-1 min-h-[300px]">
        {view === 'chart' ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartColors.sales} stopOpacity={0.1}/>
                  <stop offset="95%" stopColor={chartColors.sales} stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorConversations" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartColors.conversations} stopOpacity={0.1}/>
                  <stop offset="95%" stopColor={chartColors.conversations} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" vertical={false} />
              <XAxis 
                dataKey="date" 
                stroke="var(--color-text-muted)" 
                fontSize={10} 
                tickLine={false} 
                axisLine={false}
                tickFormatter={(val) => val.split('-').slice(1).reverse().join('/')}
              />
              <YAxis 
                stroke="var(--color-text-muted)" 
                fontSize={10} 
                tickLine={false} 
                axisLine={false}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'var(--color-surface)', 
                  borderRadius: '12px', 
                  border: '1px solid var(--color-border)',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
                labelStyle={{ fontWeight: 'bold', marginBottom: '4px', fontSize: '12px' }}
                itemStyle={{ fontSize: '11px', padding: '0' }}
              />
              <Legend iconType="circle" />
              <Area 
                name={t('dashboard.chart.sales')}
                type="monotone" 
                dataKey="sales" 
                stroke={chartColors.sales} 
                fillOpacity={1} 
                fill="url(#colorSales)" 
                strokeWidth={2}
              />
              <Area 
                name={t('dashboard.chart.conversations')}
                type="monotone" 
                dataKey="conversations" 
                stroke={chartColors.conversations} 
                fillOpacity={1} 
                fill="url(#colorConversations)" 
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="overflow-auto max-h-[300px]">
            <Table>
              <thead className="bg-[var(--color-surface-hover)] border-b border-[var(--color-border)]">
                <tr>
                  <th className="text-left py-2 px-3 text-[10px] font-bold text-[var(--color-text)] uppercase tracking-wider">{t('dashboard.chart.date')}</th>
                  <th className="text-right py-2 px-3 text-[10px] font-bold text-[var(--color-text)] uppercase tracking-wider">{t('dashboard.chart.sales')}</th>
                  <th className="text-right py-2 px-3 text-[10px] font-bold text-[var(--color-text)] uppercase tracking-wider">{t('dashboard.chart.conversations')}</th>
                  <th className="text-right py-2 px-3 text-[10px] font-bold text-[var(--color-text)] uppercase tracking-wider">{t('dashboard.chart.revenue')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-subtle)]">
                {[...data].reverse().map((day) => (
                  <tr key={day.date} className="hover:bg-[var(--color-surface-subtle)] transition-colors">
                    <td className="py-2.5 px-3 text-xs text-[var(--color-text)] font-medium">{day.date}</td>
                    <td className="py-2.5 px-3 text-xs text-right text-[var(--color-text)]">{day.sales}</td>
                    <td className="py-2.5 px-3 text-xs text-right text-[var(--color-text)]">{day.conversations}</td>
                    <td className="py-2.5 px-3 text-xs text-right font-bold text-[var(--color-text)]">{formatCurrencyCOP(day.revenueCop)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </div>
    </Card>
  );
};
