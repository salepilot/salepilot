import { useSearchParams } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';
import { DASHBOARD_RANGES, RANGE_LABEL, RANGE_PARAM, parseRange, type DashboardRange } from '../api/dashboard.constants';

export const RangeSelector = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentRange = parseRange(searchParams.get(RANGE_PARAM));

  const setRange = (range: DashboardRange) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set(RANGE_PARAM, range);
        return next;
      },
      { replace: true },
    );

  return (
    <div role="group" aria-label={t('dashboard.rangeLabel')} className="flex bg-[var(--color-surface-subtle)] p-1 rounded-xl border border-[var(--color-border-subtle)] w-full sm:w-auto">
      {DASHBOARD_RANGES.map((range) => (
        <Button
          key={range}
          variant={currentRange === range ? 'primary' : 'ghost'}
          size="sm"
          aria-pressed={currentRange === range}
          onClick={() => setRange(range)}
          className={`flex-1 sm:flex-none text-xs min-h-11 px-3 ${currentRange === range ? 'shadow-sm' : 'text-[var(--color-text-muted)]'}`}
        >
          {t(RANGE_LABEL[range])}
        </Button>
      ))}
    </div>
  );
};
