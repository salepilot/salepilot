import { useEffect, useState } from 'react';
import { Button, FormField, Icon, Input, RESPONSIVE_GRID, Select } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH, TENANT_ID_MAX_LENGTH, USER_STATUSES } from '../lib/users.constants';
import type { UsersParams } from '../lib/usersParams';

export interface UsersFiltersProps {
  params: UsersParams;
  onChange: (next: Partial<UsersParams>) => void;
  onClear: () => void;
  isDirty: boolean;
}

/** Barra de filtros: búsqueda (300 ms de pausa), estado y negocio. Todo cambio vuelve a la página 1 (lo hace la pantalla). */
export const UsersFilters = ({ params, onChange, onClear, isDirty }: UsersFiltersProps) => {
  const [queryEdit, setQueryEdit] = useState<string | null>(null);
  const [tenantEdit, setTenantEdit] = useState<string | null>(null);

  useEffect(() => {
    if (queryEdit === null && tenantEdit === null) return undefined;
    const timer = window.setTimeout(() => {
      const next: Partial<UsersParams> = {};
      if (queryEdit !== null && queryEdit.trim() !== params.q) next.q = queryEdit.trim();
      if (tenantEdit !== null && tenantEdit.trim() !== params.tenantId) next.tenantId = tenantEdit.trim();
      if (Object.keys(next).length > 0) onChange({ ...next, page: 1 });
      setQueryEdit(null);
      setTenantEdit(null);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [queryEdit, tenantEdit, params.q, params.tenantId, onChange]);

  return (
    <form
      role="search"
      aria-label={t('users.filters.label')}
      onSubmit={(event) => event.preventDefault()}
      className={`${RESPONSIVE_GRID.filters} rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4`}
    >
      <FormField label={t('users.filters.search')} className="sm:col-span-2">
        <Input
          type="search"
          value={queryEdit ?? params.q}
          maxLength={SEARCH_MAX_LENGTH}
          autoComplete="off"
          placeholder={t('users.filters.searchPlaceholder')}
          startIcon={<Icon name="Search" size="sm" />}
          onChange={(event) => setQueryEdit(event.target.value)}
        />
      </FormField>
      <FormField label={t('users.filters.status')}>
        <Select value={params.status ?? ''} onChange={(event) => onChange({ status: USER_STATUSES.find((status) => status === event.target.value) ?? null, page: 1 })}>
          <option value="">{t('users.filters.allStatuses')}</option>
          {USER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`users.status.${status}`)}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField label={t('users.filters.tenant')}>
        <Input value={tenantEdit ?? params.tenantId} maxLength={TENANT_ID_MAX_LENGTH} autoComplete="off" onChange={(event) => setTenantEdit(event.target.value)} />
      </FormField>
      {isDirty ? (
        <div className="flex items-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setQueryEdit(null);
              setTenantEdit(null);
              onClear();
            }}
          >
            <Icon name="X" size="sm" />
            {t('users.filters.clear')}
          </Button>
        </div>
      ) : null}
    </form>
  );
};
