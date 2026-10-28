import React, { useState } from 'react';
import { BarChart3, Table as TableIcon, Calendar, Activity } from 'lucide-react';
import { Card, Button, EmptyState } from '@/shared/ui';

interface DailyUsageItem {
  date: string;
  metric: string;
  count: number;
}

interface UsageHistoryChartProps {
  items: DailyUsageItem[];
}

export const UsageHistoryChart: React.FC<UsageHistoryChartProps> = ({ items }) => {
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  const maxCount = items.length > 0 ? Math.max(...items.map((i) => i.count), 10) : 10;

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--color-text)]">Historial de Consumo Diario</h3>
          <p className="text-xs text-[var(--color-text-muted)]">Volumen de mensajes y actividad en los últimos días</p>
        </div>

        {items.length > 0 && (
          <div className="flex items-center gap-1 bg-[var(--color-surface-subtle)] p-1 rounded-xl">
            <Button
              variant={viewMode === 'chart' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('chart')}
              className="text-xs h-7 px-3"
            >
              <BarChart3 size={14} className="mr-1" /> Gráfica
            </Button>
            <Button
              variant={viewMode === 'table' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('table')}
              className="text-xs h-7 px-3"
            >
              <TableIcon size={14} className="mr-1" /> Tabla
            </Button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<Activity size={24} className="text-[var(--color-text-subtle)]" />}
          title="Consumo sin datos"
          description="Sin registros de consumo para mostrar en este periodo."
        />
      ) : viewMode === 'chart' ? (
        <div className="pt-4 pb-2">
          <div className="h-48 flex items-end gap-2 sm:gap-4 border-b border-[var(--color-border)] pb-2">
            {items.map((item, idx) => {
              const heightPct = Math.round((item.count / maxCount) * 100);

              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <div className="text-[10px] font-mono text-[var(--color-text-muted)] opacity-0 group-hover:opacity-100 transition-opacity">
                    {item.count}
                  </div>
                  <div
                    className="w-full bg-indigo-600 rounded-t-md transition-all duration-300 group-hover:bg-indigo-700"
                    style={{ height: `${Math.max(heightPct, 6)}%` }}
                  />
                  <span className="text-[10px] text-[var(--color-text-subtle)] truncate max-w-[40px]">
                    {item.date.split('-').slice(1).join('/')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-hover)] text-[var(--color-text)] uppercase">
                <th scope="col" className="py-2.5 px-3">Fecha</th>
                <th scope="col" className="py-2.5 px-3">Métrica</th>
                <th scope="col" className="py-2.5 px-3 text-right">Cantidad</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {items.map((item, idx) => (
                <tr key={idx} className="hover:bg-[var(--color-surface-subtle)]/50">
                  <td className="py-2.5 px-3 font-medium text-[var(--color-text)] flex items-center gap-1.5">
                    <Calendar size={13} className="text-[var(--color-text-subtle)]" /> {item.date}
                  </td>
                  <td className="py-2.5 px-3 text-[var(--color-text-muted)]">{item.metric}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-[var(--color-text)]">
                    {item.count.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};
