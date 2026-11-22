import { useEffect, useState } from 'react';
import { Button, FormField, Icon, Input, RESPONSIVE_GRID } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { FIELD_MAX_LENGTH, FILTER_DEBOUNCE_MS } from '../lib/audit.constants';
import { isRangeInverted, type AuditParams } from '../lib/auditParams';

export interface AuditFiltersProps {
  params: AuditParams;
  onChange: (next: Partial<AuditParams>) => void;
  onClear: () => void;
  isDirty: boolean;
}

type TextField = 'action' | 'resourceType' | 'tenantId' | 'actorId';
const TEXT_FIELDS: readonly TextField[] = ['action', 'resourceType', 'tenantId', 'actorId'];

/**
 * Filtros del registro: acción, recurso, negocio, cuenta y rango de días (hora de Bogotá). Los textos se aplican tras
 * 300 ms de pausa; las fechas, al elegirlas. Un rango invertido se avisa y no lanza la consulta.
 */
export const AuditFilters = ({ params, onChange, onClear, isDirty }: AuditFiltersProps) => {
  const [draft, setDraft] = useState<Partial<Record<TextField, string>>>({});

  useEffect(() => {
    if (Object.keys(draft).length === 0) return undefined;
    const timer = window.setTimeout(() => {
      const next: Partial<AuditParams> = {};
      for (const field of TEXT_FIELDS) {
        const value = draft[field];
        if (value !== undefined && value.trim() !== params[field]) next[field] = value.trim();
      }
      if (Object.keys(next).length > 0) onChange(next);
      setDraft({});
    }, FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [draft, params, onChange]);

  const textInput = (field: TextField, label: string, placeholder?: string) => (
    <FormField label={label}>
      <Input
        value={draft[field] ?? params[field]}
        maxLength={FIELD_MAX_LENGTH}
        autoComplete="off"
        {...(placeholder ? { placeholder } : {})}
        onChange={(event) => setDraft((current) => ({ ...current, [field]: event.target.value }))}
      />
    </FormField>
  );
  const inverted = isRangeInverted(params);

  return (
    <form
      role="search"
      aria-label={t('audit.filters.label')}
      onSubmit={(event) => event.preventDefault()}
      className={`${RESPONSIVE_GRID.filters} rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4`}
    >
      {textInput('action', t('audit.filters.action'), t('audit.filters.actionPlaceholder'))}
      {textInput('resourceType', t('audit.filters.resourceType'), t('audit.filters.resourceTypePlaceholder'))}
      {textInput('tenantId', t('audit.filters.tenantId'))}
      {textInput('actorId', t('audit.filters.actorId'))}
      <FormField label={t('audit.filters.from')}>
        <Input type="date" value={params.from} {...(params.to === '' ? {} : { max: params.to })} onChange={(event) => onChange({ from: event.target.value })} />
      </FormField>
      <FormField label={t('audit.filters.to')} error={inverted ? t('audit.filters.rangeInvalid') : undefined}>
        <Input type="date" value={params.to} {...(params.from === '' ? {} : { min: params.from })} error={inverted} onChange={(event) => onChange({ to: event.target.value })} />
      </FormField>
      {isDirty ? (
        <div className="flex items-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setDraft({});
              onClear();
            }}
          >
            <Icon name="X" size="sm" />
            {t('audit.filters.clear')}
          </Button>
        </div>
      ) : null}
    </form>
  );
};
