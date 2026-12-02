import React, { useId } from 'react';
import { Button, FormField, Icon, IconButton, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import type { ClosureInput } from '../../model/agendaForms';

interface ClosuresEditorProps {
  value: ClosureInput[];
  onChange: (next: ClosureInput[]) => void;
  disabled?: boolean;
}

const REASON_MAX = 120;

/** Días completos sin atención (festivos, vacaciones). Ambas fechas se incluyen. */
export const ClosuresEditor: React.FC<ClosuresEditorProps> = ({ value, onChange, disabled = false }) => {
  const { t } = useTranslation();
  const idPrefix = useId();
  const patch = (index: number, change: Partial<ClosureInput>) => onChange(value.map((item, at) => (at === index ? { ...item, ...change } : item)));

  return (
    <div className="space-y-3">
      {value.length === 0 && <p className="text-sm text-[var(--color-text-muted)]">{t('bookingsSetup.closures.empty')}</p>}
      {value.map((closure, index) => (
        <div key={index} className="space-y-3 rounded-xl border border-[var(--color-border)] p-3">
          <div className={RESPONSIVE_GRID.form}>
            <FormField label={t('bookingsSetup.closures.from')}>
              <Input id={`${idPrefix}-${index}-from`} type="date" value={closure.startDate} disabled={disabled} onChange={(event) => patch(index, { startDate: event.target.value })} />
            </FormField>
            <FormField label={t('bookingsSetup.closures.to')}>
              <Input id={`${idPrefix}-${index}-to`} type="date" value={closure.endDate} disabled={disabled} onChange={(event) => patch(index, { endDate: event.target.value })} />
            </FormField>
            <FormField label={t('bookingsSetup.closures.reason')}>
              <Input
                id={`${idPrefix}-${index}-reason`}
                value={closure.reason ?? ''}
                maxLength={REASON_MAX}
                disabled={disabled}
                onChange={(event) =>
                  patch(index, {
                    reason: event.target.value === '' ? null : event.target.value,
                  })
                }
              />
            </FormField>
          </div>
          {!disabled && (
            <div className="flex justify-end">
              <IconButton
                variant="ghost"
                data-write
                aria-label={t('bookingsSetup.closures.remove', {
                  index: index + 1,
                })}
                title={t('bookingsSetup.closures.remove', { index: index + 1 })}
                icon={<Icon name="Trash2" size={16} />}
                onClick={() => onChange(value.filter((_, at) => at !== index))}
              />
            </div>
          )}
        </div>
      ))}
      {!disabled && (
        <Button variant="outline" onClick={() => onChange([...value, { startDate: '', endDate: '', reason: null }])}>
          <Icon name="Plus" size={16} />
          <span>{t('bookingsSetup.closures.add')}</span>
        </Button>
      )}
    </div>
  );
};
