import { useEffect, useState } from 'react';
import { Button, FormField, Icon, Input, RESPONSIVE_GRID } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { todayBogota } from '@/shared/lib';
import { MAX_RANGE_DAYS, PRESET_DAYS, PRESET_OPTIONS, TENANT_STATUSES } from '../lib/dashboard.constants';
import { presetOf, type DashboardParams } from '../lib/dashboardParams';
import { presetRange, rangeProblem, type RangeProblem } from '../lib/dateRange';

export interface DashboardFiltersProps {
  params: DashboardParams;
  /** Quien no puede ver negocios (`tenant:read`) no ve el filtro por negocio: mínimo privilegio, solo UX. */
  canFilterTenant: boolean;
  onChange: (next: Partial<DashboardParams>) => void;
  onClear: () => void;
  isDirty: boolean;
}

const SELECT_CLASSES =
  'min-h-[44px] w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-base text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-primary)]';

const TENANT_PAUSE_MS = 300;

const problemText = (problem: RangeProblem): string =>
  problem === 'order'
    ? t('dashboard.validation.order')
    : problem === 'future'
      ? t('dashboard.validation.future')
      : problem === 'tooLong'
        ? t('dashboard.validation.tooLong', { days: MAX_RANGE_DAYS })
        : t('dashboard.validation.invalid');

/**
 * Barra de filtros: periodo (presets y fechas), estado del negocio y negocio. Cada cambio válido va a la URL
 * (con `replace`, lo hace la pantalla). Un rango inválido muestra el error en el campo y no se aplica ni llama al API.
 */
export const DashboardFilters = ({ params, canFilterTenant, onChange, onClear, isDirty }: DashboardFiltersProps) => {
  const today = todayBogota();
  // Borradores: solo existen mientras difieren de la URL (fecha incompleta o inválida, negocio a medio escribir).
  const [rangeDraft, setRangeDraft] = useState<{ from: string; to: string } | null>(null);
  const [tenantEdit, setTenantEdit] = useState<string | null>(null);
  const draft = rangeDraft ?? { from: params.from, to: params.to };
  const tenantDraft = tenantEdit ?? params.tenantId ?? '';
  const preset = presetOf(draft.from, draft.to, today);
  const problem = rangeProblem(draft.from, draft.to, today);

  // El negocio se aplica tras una pausa: no se pide una consulta por cada letra.
  useEffect(() => {
    if (tenantEdit === null) return undefined;
    const timer = window.setTimeout(() => {
      const clean = tenantEdit.trim();
      onChange({ tenantId: clean === '' ? null : clean });
      setTenantEdit(null);
    }, TENANT_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [tenantEdit, onChange]);

  const setRange = (from: string, to: string): void => {
    if (rangeProblem(from, to, today) === null) {
      setRangeDraft(null);
      onChange({ from, to });
    } else {
      setRangeDraft({ from, to });
    }
  };

  const handleClear = (): void => {
    setRangeDraft(null);
    setTenantEdit(null);
    onClear();
  };

  const onPreset = (value: string): void => {
    const days = PRESET_DAYS.find((candidate) => `d${candidate}` === value);
    if (days !== undefined) {
      const range = presetRange(days, today);
      setRange(range.from, range.to);
    }
  };

  const onStatus = (value: string): void => {
    onChange({ status: TENANT_STATUSES.find((status) => status === value) ?? null });
  };

  return (
    <form
      role="search"
      aria-label={t('dashboard.filters.label')}
      onSubmit={(event) => event.preventDefault()}
      className={`${RESPONSIVE_GRID.filters} rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4`}
    >
      <FormField label={t('dashboard.filters.preset')}>
        <select className={SELECT_CLASSES} value={preset} onChange={(event) => onPreset(event.target.value)}>
          {PRESET_OPTIONS.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {t(option.labelKey)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('dashboard.filters.from')} error={problem !== null ? problemText(problem) : undefined}>
        <Input type="date" max={today} value={draft.from} onChange={(event) => setRange(event.target.value, draft.to)} />
      </FormField>
      <FormField label={t('dashboard.filters.to')}>
        <Input type="date" max={today} value={draft.to} onChange={(event) => setRange(draft.from, event.target.value)} />
      </FormField>
      <FormField label={t('dashboard.filters.status')}>
        <select className={SELECT_CLASSES} value={params.status ?? ''} onChange={(event) => onStatus(event.target.value)}>
          <option value="">{t('dashboard.filters.allStatuses')}</option>
          {TENANT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`dashboard.filters.statuses.${status}`)}
            </option>
          ))}
        </select>
      </FormField>
      {canFilterTenant ? (
        <FormField label={t('dashboard.filters.tenant')} hint={t('dashboard.filters.tenantHint')}>
          <Input value={tenantDraft} maxLength={64} autoComplete="off" onChange={(event) => setTenantEdit(event.target.value)} />
        </FormField>
      ) : null}
      {isDirty ? (
        <div className="flex items-end">
          <Button type="button" variant="outline" size="md" onClick={handleClear}>
            <Icon name="X" size="sm" />
            {t('dashboard.filters.clear')}
          </Button>
        </div>
      ) : null}
    </form>
  );
};
