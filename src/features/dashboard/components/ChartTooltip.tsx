import { formatDate } from '@/shared/i18n';
import { dateKeyToBogotaDate } from './chartDate';

interface TooltipEntry {
  name?: string | number;
  value?: string | number;
  color?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: TooltipEntry[];
}

/** Tooltip con clases de tema en lugar de estilos en línea. */
export const ChartTooltip = ({ active, label, payload }: ChartTooltipProps) => {
  if (!active || !payload || payload.length === 0) return null;
  const date = typeof label === 'string' ? formatDate(dateKeyToBogotaDate(label)) : label;
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-md text-xs">
      <p className="font-bold text-[var(--color-text)] mb-1">{date}</p>
      <ul className="space-y-0.5">
        {payload.map((entry) => (
          <li key={String(entry.name)} className="text-[var(--color-text-muted)]">
            {entry.name}: <span className="font-semibold text-[var(--color-text)]">{entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
