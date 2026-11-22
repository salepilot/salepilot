import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, IconButton, Input, Select } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { Dialog, MutationNotice, ReasonField } from '@/shared/ui';
import type { Flag } from '../api/flagSchema';
import type { FlagChange } from '../api/flagsApi';
import type { ReasonActionState } from '@/shared/hooks';
import { changeFromValues, flagFormSchema, valuesFromFlag, type FlagFormValues } from '../lib/flagForm';
import { OVERRIDES_MAX, SCOPE_ID_MAX_LENGTH, SCOPE_KINDS } from '../lib/flags.constants';

interface FlagFormProps {
  flag: Flag;
  state: ReasonActionState<Flag, FlagChange>;
  onReload: () => void;
}

const FlagForm = ({ flag, state, onReload }: FlagFormProps) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<FlagFormValues>({ resolver: zodResolver(flagFormSchema), mode: 'onChange', defaultValues: valuesFromFlag(flag) });
  const { fields, append, remove } = useFieldArray({ control, name: 'overrides' });
  const reasonLength = useWatch({ control, name: 'reason' }).length;
  const onSubmit = handleSubmit((values) => state.submit(values.reason, changeFromValues(values)));

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-[var(--color-border)] px-3 text-sm has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
        <input type="checkbox" className="size-5 accent-[var(--color-primary)]" disabled={state.isPending} {...register('enabled')} />
        <span className="min-w-0 break-words">{t('flags.dialog.enabled')}</span>
      </label>

      <fieldset className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--color-border)] p-3" disabled={state.isPending}>
        <legend className="px-1 text-sm font-semibold">{t('flags.dialog.overridesTitle')}</legend>
        <p className="text-xs text-[var(--color-text-muted)]">{t('flags.dialog.overridesHint')}</p>
        {fields.length === 0 ? <p className="text-sm text-[var(--color-text-muted)]">{t('flags.dialog.overridesEmpty')}</p> : null}
        <ul className="flex max-h-72 flex-col gap-3 overflow-y-auto">
          {fields.map((field, index) => {
            const idError = errors.overrides?.[index]?.id?.message;
            return (
              <li key={field.id} className="grid min-w-0 grid-cols-1 gap-2 rounded-xl bg-[var(--color-surface-subtle)] p-3 sm:grid-cols-[9rem_1fr_auto]">
                <FormField label={t('flags.dialog.kind')}>
                  <Select {...register(`overrides.${index}.kind`)}>
                    {SCOPE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind === 'tenant' ? t('flags.dialog.kindTenant') : t('flags.dialog.kindSegment')}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField label={t('flags.dialog.scopeId')} error={idError}>
                  <Input {...register(`overrides.${index}.id`)} maxLength={SCOPE_ID_MAX_LENGTH} autoComplete="off" error={Boolean(idError)} />
                </FormField>
                <div className="flex items-end justify-between gap-2 sm:justify-end">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" className="size-5 accent-[var(--color-primary)]" {...register(`overrides.${index}.enabled`)} />
                    {t('flags.dialog.overrideEnabled')}
                  </label>
                  <IconButton aria-label={t('flags.dialog.removeOverride', { index: index + 1 })} variant="ghost" icon={<Icon name="Trash2" size="sm" />} onClick={() => remove(index)} />
                </div>
              </li>
            );
          })}
        </ul>
        {errors.overrides?.message ? <p className="text-sm text-[var(--color-danger-text)]">{errors.overrides.message}</p> : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          disabled={fields.length >= OVERRIDES_MAX}
          onClick={() => append({ kind: 'tenant', id: '', enabled: true })}
        >
          <Icon name="Plus" size="sm" />
          {t('flags.dialog.addOverride')}
        </Button>
      </fieldset>

      <ReasonField registration={register('reason')} error={errors.reason?.message} length={reasonLength} disabled={state.isPending} />

      <MutationNotice
        error={state.error}
        isInvalid={state.isInvalid}
        conflict={{ active: state.isConflict, title: t('flags.conflict.title'), body: t('flags.conflict.body'), onReload }}
        onRetry={() => void onSubmit()}
      />

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" disabled={!isValid || state.isPending || state.isConflict} isLoading={state.isPending}>
          <Icon name="Check" size="sm" />
          {state.isPending ? t('flags.dialog.submitting') : t('flags.dialog.submit')}
        </Button>
      </div>
    </form>
  );
};

export interface FlagEditDialogProps {
  state: ReasonActionState<Flag, FlagChange>;
  onReload: () => void;
}

/** Edición de una bandera con confirmación y motivo obligatorio. Afecta a la plataforma: no se cierra por Escape ni clic fuera. */
export const FlagEditDialog = ({ state, onReload }: FlagEditDialogProps) => (
  <Dialog open={state.target !== null} onClose={state.close} dismissible={false} title={t('flags.dialog.title')} description={state.target ? `${state.target.key}. ${t('flags.dialog.description')}` : t('flags.dialog.description')}>
    {state.target !== null ? <FlagForm key={`${state.target.key}:${state.target.version}`} flag={state.target} state={state} onReload={onReload} /> : null}
  </Dialog>
);
