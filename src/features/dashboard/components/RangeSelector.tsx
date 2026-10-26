import { useSearchParams } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';

export const RangeSelector = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentRange = searchParams.get('range') || '7d';

  const setRange = (range: string) => {
    setSearchParams({ range });
  };

  const ranges = [
    { label: t('dashboard.range.last7Days'), value: '7d' },
    { label: t('dashboard.range.last30Days'), value: '30d' },
    { label: t('dashboard.range.last90Days'), value: '90d' },
  ];

  return (
    <div className="flex bg-[var(--color-surface-subtle)] p-1 rounded-xl border border-[var(--color-border-subtle)] w-full sm:w-auto">
      {ranges.map((range) => (
        <Button
          key={range.value}
          variant={currentRange === range.value ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setRange(range.value)}
          className={`flex-1 sm:flex-none text-[11px] sm:text-xs h-8 px-3 ${
            currentRange === range.value 
              ? 'shadow-sm' 
              : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          {range.label}
        </Button>
      ))}
    </div>
  );
};
