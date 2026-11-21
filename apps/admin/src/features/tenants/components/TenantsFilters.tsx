import { useEffect, useState } from 'react';
import { Button, FormField, Icon, Input, RESPONSIVE_GRID } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { SELECT_CLASSES } from '@/shared/ui';
import { SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH, SORT_OPTIONS, TENANT_STATUSES } from '../lib/tenants.constants';
import type { TenantsParams } from '../lib/tenantsParams';

export interface TenantsFiltersProps {
  params: TenantsParams;
  onChange: (next: Partial<TenantsParams>) => void;
  onClear: () => void;
  isDirty: boolean;
  /** Mientras no hay tabla (sin cabeceras ordenables) se ofrece un selector de orden. */
  showSort?: boolean;
}

/**
 * Barra de filtros del listado: búsqueda y estado. La búsqueda se aplica tras 300 ms de pausa (no una consulta por
 * letra) y todo cambio vuelve a la página 1 (lo hace la pantalla, con `replace`, sin apilar historial).
 */
export const TenantsFilters = ({ params, onChange, onClear, isDirty, showSort = false }: TenantsFiltersProps) => {
  // Borrador de la búsqueda: solo existe mientras difiere de la URL (texto a medio escribir).
  const [queryEdit, setQueryEdit] = useState<string | null>(null);
  const queryDraft = queryEdit ?? params.q;

  useEffect(() => {
    if (queryEdit === null) return undefined;
    const timer = window.setTimeout(() => {
      const clean = queryEdit.trim();
      if (clean !== params.q) onChange({ q: clean, page: 1 });
      setQueryEdit(null);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [queryEdit, params.q, onChange]);

  const handleClear = (): void => {
    setQueryEdit(null);
    onClear();
  };

  return (
    <form
      role="search"
      aria-label={t('tenants.filters.label')}
      onSubmit={(event) => event.preventDefault()}
      className={`${RESPONSIVE_GRID.filters} rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4`}
    >
      <FormField label={t('tenants.filters.search')} className="sm:col-span-2">
        <Input
          type="search"
          value={queryDraft}
          maxLength={SEARCH_MAX_LENGTH}
          autoComplete="off"
          placeholder={t('tenants.filters.searchPlaceholder')}
          startIcon={<Icon name="Search" size="sm" />}
          onChange={(event) => setQueryEdit(event.target.value)}
        />
      </FormField>
      <FormField label={t('tenants.filters.status')}>
        <select
          className={SELECT_CLASSES}
          value={params.status ?? ''}
          onChange={(event) => onChange({ status: TENANT_STATUSES.find((status) => status === event.target.value) ?? null, page: 1 })}
        >
          <option value="">{t('tenants.filters.allStatuses')}</option>
          {TENANT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`tenants.status.${status}`)}
            </option>
          ))}
        </select>
      </FormField>
      {showSort ? (
        <FormField label={t('tenants.filters.sort')}>
          <select
            className={SELECT_CLASSES}
            value={`${params.sort}:${params.dir}`}
            onChange={(event) => {
              const option = SORT_OPTIONS.find((candidate) => `${candidate.sort}:${candidate.dir}` === event.target.value);
              if (option) onChange({ sort: option.sort, dir: option.dir, page: 1 });
            }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={`${option.sort}:${option.dir}`} value={`${option.sort}:${option.dir}`}>
                {t(option.labelKey)}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}
      {isDirty ? (
        <div className="flex items-end">
          <Button type="button" variant="outline" size="md" onClick={handleClear}>
            <Icon name="X" size="sm" />
            {t('tenants.filters.clear')}
          </Button>
        </div>
      ) : null}
    </form>
  );
};
