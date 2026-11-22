import { useFieldArray, useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, IconButton, Input } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { ErrorState } from '@/shared/ui';
import type { SandboxScenarios } from '../api/sandboxSchema';
import type { ScenariosSaveState } from '../hooks/useSandbox';
import { FLAG_OVERRIDES_MAX, LATENCY_MAX_MS } from '../lib/sandbox.constants';
import { formFromScenarios, scenariosFormSchema, scenariosFromForm, type ScenariosFormInput, type ScenariosFormValues } from '../lib/scenariosForm';

const Toggle = ({ label, hint, disabled, registration }: { label: string; hint: string; disabled: boolean; registration: UseFormRegisterReturn }) => (
  <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
    <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" disabled={disabled} {...registration} />
    <span className="min-w-0">
      <span className="block font-medium">{label}</span>
      <span className="block text-xs text-[var(--color-text-muted)]">{hint}</span>
    </span>
  </label>
);

export interface ScenariosFormProps {
  scenarios: SandboxScenarios;
  state: ScenariosSaveState;
}

/**
 * Escenarios de prueba de la cuenta (RHF + Zod): tres interruptores, retardo y banderas sustituidas. Guardar no pide
 * motivo (no hay datos de producción en juego, el contrato no lo exige); el éxito se anuncia y el error conserva lo escrito.
 */
export const ScenariosForm = ({ scenarios, state }: ScenariosFormProps) => {
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty },
  } = useForm<ScenariosFormInput, unknown, ScenariosFormValues>({ resolver: zodResolver(scenariosFormSchema), mode: 'onChange', defaultValues: formFromScenarios(scenarios) });
  const { fields, append, remove } = useFieldArray({ control, name: 'flags' });
  const onSubmit = handleSubmit((values) => state.save(scenariosFromForm(values)));
  const latencyError = errors.latencyMs?.message;

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="sandbox-scenarios-title" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <div>
        <h2 id="sandbox-scenarios-title" className="text-base font-semibold">
          {t('sandbox.scenarios.title')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">{t('sandbox.scenarios.description')}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Toggle label={t('sandbox.scenarios.emptyState')} hint={t('sandbox.scenarios.emptyStateHint')} disabled={state.isSaving} registration={register('emptyState')} />
        <Toggle label={t('sandbox.scenarios.forceError')} hint={t('sandbox.scenarios.forceErrorHint')} disabled={state.isSaving} registration={register('forceError')} />
        <Toggle label={t('sandbox.scenarios.quotaExceeded')} hint={t('sandbox.scenarios.quotaExceededHint')} disabled={state.isSaving} registration={register('quotaExceeded')} />
      </div>
      <FormField label={t('sandbox.scenarios.latencyMs')} hint={t('sandbox.scenarios.latencyHint', { max: LATENCY_MAX_MS })} error={latencyError} className="max-w-xs">
        <Input type="number" inputMode="numeric" min={0} max={LATENCY_MAX_MS} step={50} disabled={state.isSaving} error={Boolean(latencyError)} {...register('latencyMs')} />
      </FormField>

      <fieldset className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--color-border)] p-3" disabled={state.isSaving}>
        <legend className="px-1 text-sm font-semibold">{t('sandbox.scenarios.flagsTitle')}</legend>
        <p className="text-xs text-[var(--color-text-muted)]">{t('sandbox.scenarios.flagsHint')}</p>
        {fields.length === 0 ? <p className="text-sm text-[var(--color-text-muted)]">{t('sandbox.scenarios.flagsEmpty')}</p> : null}
        <ul className="flex flex-col gap-3">
          {fields.map((field, index) => {
            const keyError = errors.flags?.[index]?.key?.message;
            return (
              <li key={field.id} className="grid min-w-0 grid-cols-1 gap-2 rounded-xl bg-[var(--color-surface-subtle)] p-3 sm:grid-cols-[1fr_auto]">
                <FormField label={t('sandbox.scenarios.flagKey')} error={keyError}>
                  <Input autoComplete="off" error={Boolean(keyError)} {...register(`flags.${index}.key`)} />
                </FormField>
                <div className="flex items-end justify-between gap-2">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" className="size-5 accent-[var(--color-primary)]" {...register(`flags.${index}.enabled`)} />
                    {t('sandbox.scenarios.flagEnabled')}
                  </label>
                  <IconButton aria-label={t('sandbox.scenarios.removeFlag', { index: index + 1 })} variant="ghost" icon={<Icon name="Trash2" size="sm" />} onClick={() => remove(index)} />
                </div>
              </li>
            );
          })}
        </ul>
        <Button type="button" variant="outline" size="sm" className="self-start" disabled={fields.length >= FLAG_OVERRIDES_MAX} onClick={() => append({ key: '', enabled: true })}>
          <Icon name="Plus" size="sm" />
          {t('sandbox.scenarios.addFlag')}
        </Button>
      </fieldset>

      {state.error !== null ? <ErrorState error={state.error} title={t('sandbox.scenarios.saveErrorTitle')} onRetry={() => void onSubmit()} /> : null}
      <p role="status" aria-live="polite" className={state.saved ? 'flex items-center gap-2 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {state.saved ? (
          <>
            <Icon name="CircleCheck" size="sm" />
            {t('sandbox.scenarios.saved')}
          </>
        ) : null}
      </p>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={!isDirty || state.isSaving}
          onClick={() => {
            reset(formFromScenarios(scenarios));
            state.dismiss();
          }}
        >
          <Icon name="X" size="sm" />
          {t('sandbox.scenarios.reset')}
        </Button>
        <Button type="submit" variant="primary" disabled={!isDirty || state.isSaving} isLoading={state.isSaving}>
          <Icon name="Check" size="sm" />
          {state.isSaving ? t('sandbox.scenarios.saving') : t('sandbox.scenarios.save')}
        </Button>
      </div>
    </form>
  );
};
