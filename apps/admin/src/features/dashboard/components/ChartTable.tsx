import { useMemo, useState } from 'react';
import { Icon } from '@salepilot/ui';
import { formatCalendarDate, formatNumber, t } from '@/shared/i18n';
import type { Overview, OverviewPoint } from '../api/overviewSchema';

type SortKey = 'date' | 'activeUsers' | 'signups' | 'messages';
type SortDirection = 'ascending' | 'descending';

const COLUMNS: readonly { key: SortKey; label: () => string }[] = [
  { key: 'date', label: () => t('dashboard.charts.date') },
  { key: 'activeUsers', label: () => t('dashboard.kpis.dailyActiveUsers') },
  { key: 'signups', label: () => t('dashboard.kpis.newSignups') },
  { key: 'messages', label: () => t('dashboard.kpis.messages') },
];

const compare = (a: OverviewPoint, b: OverviewPoint, key: SortKey): number => (key === 'date' ? a.date.localeCompare(b.date) : a[key] - b[key]);

/**
 * Alternativa de tabla a las gráficas (`?view=table`): mismos datos, cabeceras ordenables con `aria-sort`
 * y totales que coinciden con las tarjetas. Ordena lo cargado, sin nuevas peticiones.
 */
export const ChartTable = ({ overview }: { overview: Overview }) => {
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({ key: 'date', direction: 'ascending' });
  const rows = useMemo(() => {
    const sorted = [...overview.series].sort((a, b) => compare(a, b, sort.key));
    return sort.direction === 'ascending' ? sorted : sorted.reverse();
  }, [overview.series, sort]);
  const toggle = (key: SortKey): void =>
    setSort((current) => ({ key, direction: current.key === key && current.direction === 'ascending' ? 'descending' : 'ascending' }));

  return (
    <div className="max-h-[32rem] overflow-auto rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)]">
      <table className="w-full min-w-[20rem] border-collapse text-sm">
        <caption className="sr-only">{t('dashboard.charts.tableCaption', { from: overview.range.from, to: overview.range.to })}</caption>
        <thead className="sticky top-0 bg-[var(--color-surface-card)]">
          <tr>
            {COLUMNS.map((column) => {
              const active = sort.key === column.key;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={active ? sort.direction : 'none'}
                  className={`border-b border-[var(--color-border-subtle)] p-0 font-semibold ${column.key === 'date' ? 'text-left' : 'text-right'}`}
                >
                  <button
                    type="button"
                    onClick={() => toggle(column.key)}
                    className={`inline-flex min-h-[44px] w-full items-center gap-1 px-3 text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-primary)] ${column.key === 'date' ? 'justify-start' : 'justify-end'}`}
                  >
                    <span>{column.label()}</span>
                    <Icon name="ChevronDown" size="xs" className={active && sort.direction === 'ascending' ? 'rotate-180' : active ? '' : 'opacity-30'} />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.date} className="border-b border-[var(--color-border-subtle)] last:border-0">
              <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium text-[var(--color-text)]">
                {formatCalendarDate(row.date, { day: 'numeric', month: 'short', year: 'numeric' })}
              </th>
              <td className="px-3 py-2 text-right tabular-nums">{formatNumber(row.activeUsers)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatNumber(row.signups)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{formatNumber(row.messages)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-[var(--color-border)] font-semibold">
            <th scope="row" className="px-3 py-2 text-left">{t('dashboard.charts.total')}</th>
            <td className="px-3 py-2 text-right text-xs font-normal text-[var(--color-text-muted)]">{t('dashboard.charts.notAdditive')}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatNumber(overview.kpis.newSignups)}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatNumber(overview.kpis.usage.messages)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
