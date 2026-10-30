import { useSearchParams } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { Select } from '@/shared/ui';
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
    <div className="w-full sm:w-56">
      <label htmlFor="dashboard-range" className="sr-only">
        {t('dashboard.rangeLabel')}
      </label>
      <Select
        id="dashboard-range"
        aria-label={t('dashboard.rangeLabel')}
        value={currentRange}
        onChange={(event) => setRange(parseRange(event.target.value))}
        options={DASHBOARD_RANGES.map((range) => ({ value: range, label: t(RANGE_LABEL[range]) }))}
        className="text-sm"
      />
    </div>
  );
};
