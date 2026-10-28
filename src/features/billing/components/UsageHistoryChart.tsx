import React from 'react';
import { BarChart3, Table as TableIcon, Activity } from 'lucide-react';
import { Card, Button, EmptyState, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/shared/ui';
import { useTranslation, formatDate, formatNumber } from '@/shared/i18n';
import { usePersistentSelection } from '@/shared/hooks';
import { USAGE_VIEW_STORAGE_KEY, USAGE_VIEW_MODES, USAGE_VIEW_DEFAULT } from '../api/billing.constants';

interface DailyUsageItem {
  date: string;
  metric: string;
  count: number;
}

interface UsageHistoryChartProps {
  items: DailyUsageItem[];
}

const MIN_BAR_PERCENT = 6;

const toLocalDate = (value: string): Date => new Date(`${value}T12:00:00`);

export const UsageHistoryChart: React.FC<UsageHistoryChartProps> = ({ items }) => {
  const { t } = useTranslation();
  const [viewMode, setViewMode] = usePersistentSelection(USAGE_VIEW_STORAGE_KEY, USAGE_VIEW_MODES, USAGE_VIEW_DEFAULT);
  const maxCount = Math.max(...items.map((item) => item.count), 1);

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--color-text)]">{t('billing.usageHistory')}</h2>
          <p className="text-xs text-[var(--color-text-muted)]">{t('billing.usageHistoryDesc')}</p>
        </div>

        {items.length > 0 && (
          <div role="group" aria-label={t('billing.viewMode')} className="flex items-center gap-1 bg-[var(--color-surface-subtle)] p-1 rounded-xl">
            <Button variant={viewMode === 'chart' ? 'primary' : 'ghost'} size="sm" aria-pressed={viewMode === 'chart'} onClick={() => setViewMode('chart')} className="text-xs min-h-11 px-3">
              <BarChart3 size={14} aria-hidden="true" className="mr-1" /> {t('billing.chartView')}
            </Button>
            <Button variant={viewMode === 'table' ? 'primary' : 'ghost'} size="sm" aria-pressed={viewMode === 'table'} onClick={() => setViewMode('table')} className="text-xs min-h-11 px-3">
              <TableIcon size={14} aria-hidden="true" className="mr-1" /> {t('billing.tableView')}
            </Button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<Activity size={24} aria-hidden="true" />} title={t('billing.noUsageTitle')} description={t('billing.noUsageDesc')} />
      ) : viewMode === 'chart' ? (
        <ul className="h-48 flex items-end gap-2 sm:gap-4 border-b border-[var(--color-border)] pb-2">
          {items.map((item) => (
            <li key={`${item.date}-${item.metric}`} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <span className="text-xs text-[var(--color-text-muted)]">{formatNumber(item.count)}</span>
              <div className="w-full bg-[var(--color-primary)] rounded-t-md" style={{ height: `${Math.max(Math.round((item.count / maxCount) * 100), MIN_BAR_PERCENT)}%` }} />
              <span className="text-xs text-[var(--color-text-muted)] truncate max-w-full">{formatDate(toLocalDate(item.date), { dateStyle: undefined, day: '2-digit', month: '2-digit' })}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('billing.colDate')}</TableHead>
              <TableHead>{t('billing.colMetric')}</TableHead>
              <TableHead className="text-right">{t('billing.colCount')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={`${item.date}-${item.metric}`}>
                <TableCell className="font-medium">{formatDate(toLocalDate(item.date))}</TableCell>
                <TableCell>{item.metric}</TableCell>
                <TableCell className="text-right font-bold">{formatNumber(item.count)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
};
