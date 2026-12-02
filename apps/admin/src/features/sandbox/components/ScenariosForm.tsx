import { useCallback, useState } from 'react';
import { Button, FormField, Icon, Input, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { useMutation, useResource } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { ErrorState, LoadingRegion, SELECT_CLASSES, Switch } from '@/shared/ui';
import { fetchFlagKeys } from '../api/flagKeysApi';
import { FORCED_STATUSES, fetchScenarios, MAX_LATENCY_MS, saveScenarios, type Scenarios } from '../api/sandboxApi';

type Tri = '' | 'on' | 'off';
/** Valores del selector de una bandera forzada (identificadores, no texto visible). */
const TRI_ON = 'on';
const TRI_OFF = 'off';

const triOf = (value: boolean | undefined): Tri => (value === undefined ? '' : value ? 'on' : 'off');

const withOverride = (overrides: Record<string, boolean>, key: string, tri: Tri): Record<string, boolean> => {
  const next = Object.fromEntries(Object.entries(overrides).filter(([name]) => name !== key));
  return tri === '' ? next : { ...next, [key]: tri === 'on' };
};

const ScenariosEditor = ({ initial, flagKeys, canUse, onSaved }: { initial: Scenarios; flagKeys: readonly string[]; canUse: boolean; onSaved: (scenarios: Scenarios) => void }) => {
  const [draft, setDraft] = useState<Scenarios>(initial);
  const [latencyText, setLatencyText] = useState(String(initial.latencyMs));
  const latency = Number(latencyText);
  const latencyError = !Number.isInteger(latency) || latency < 0 || latency > MAX_LATENCY_MS ? t('sandbox.scenarios.latencyInvalid', { max: MAX_LATENCY_MS }) : undefined;
  const run = useCallback((input: Scenarios) => saveScenarios(input), []);
  const mutation = useMutation(run, onSaved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const disabled = !canUse || mutation.isPending;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (latencyError === undefined) mutation.submit({ ...draft, latencyMs: latency });
      }}
    >
      <Switch label={t('sandbox.scenarios.emptyState')} description={t('sandbox.scenarios.emptyStateHint')} checked={draft.emptyState} onChange={(next) => setDraft({ ...draft, emptyState: next })} disabled={disabled} />
      <Switch label={t('sandbox.scenarios.forceError')} description={t('sandbox.scenarios.forceErrorHint')} checked={draft.forceError} onChange={(next) => setDraft({ ...draft, forceError: next })} disabled={disabled} />
      <Switch label={t('sandbox.scenarios.quotaExceeded')} description={t('sandbox.scenarios.quotaExceededHint')} checked={draft.quotaExceeded} onChange={(next) => setDraft({ ...draft, quotaExceeded: next })} disabled={disabled} />
      <FormField label={t('sandbox.scenarios.forcedStatus')} hint={t('sandbox.scenarios.forcedStatusHint')}>
        <select
          className={SELECT_CLASSES}
          value={draft.forcedStatus === null ? '' : String(draft.forcedStatus)}
          disabled={disabled}
          onChange={(event) => setDraft({ ...draft, forcedStatus: FORCED_STATUSES.find((status) => String(status) === event.target.value) ?? null })}
        >
          <option value="">{t('sandbox.scenarios.forcedNone')}</option>
          {FORCED_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`sandbox.scenarios.forced.s${status}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('sandbox.scenarios.latency')} hint={t('sandbox.scenarios.latencyHint', { max: MAX_LATENCY_MS })} error={latencyError}>
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={MAX_LATENCY_MS}
          step={50}
          value={latencyText}
          disabled={disabled}
          onChange={(event) => {
            setLatencyText(event.target.value);
            const next = Number(event.target.value);
            if (Number.isInteger(next)) setDraft((current) => ({ ...current, latencyMs: next }));
          }}
        />
      </FormField>

      {flagKeys.length > 0 ? (
        <fieldset className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] p-3" disabled={disabled}>
          <legend className="px-1 text-sm font-semibold">{t('sandbox.scenarios.flags')}</legend>
          <p className="text-xs text-[var(--color-text-muted)]">{t('sandbox.scenarios.flagsHint')}</p>
          {flagKeys.map((key) => (
            <FormField key={key} label={<span className="break-all font-mono text-xs">{key}</span>}>
              <select
                className={SELECT_CLASSES}
                value={triOf(draft.flagOverrides[key])}
                onChange={(event) => setDraft({ ...draft, flagOverrides: withOverride(draft.flagOverrides, key, event.target.value === 'on' ? 'on' : event.target.value === 'off' ? 'off' : '') })}
              >
                <option value="">{t('sandbox.scenarios.flagDefault')}</option>
                <option value={TRI_ON}>{t('sandbox.scenarios.flagOn')}</option>
                <option value={TRI_OFF}>{t('sandbox.scenarios.flagOff')}</option>
              </select>
            </FormField>
          ))}
        </fieldset>
      ) : null}

      {mutation.error !== null ? <ErrorState error={mutation.error} title={t('sandbox.scenarios.saveErrorTitle')} onRetry={() => latencyError === undefined && mutation.submit({ ...draft, latencyMs: latency })} /> : null}
      {canUse ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || mutation.isPending}
            onClick={() => {
              setDraft(initial);
              setLatencyText(String(initial.latencyMs));
              mutation.reset();
            }}
          >
            <Icon name="Undo2" size="sm" />
            {t('sandbox.scenarios.discard')}
          </Button>
          <Button type="submit" disabled={!dirty || latencyError !== undefined || mutation.isPending} isLoading={mutation.isPending}>
            <Icon name="Save" size="sm" />
            {mutation.isPending ? t('reason.submitting') : t('sandbox.scenarios.save')}
          </Button>
        </div>
      ) : null}
    </form>
  );
};

/** Escenarios de prueba de la cuenta: se cargan, se editan como borrador local y se guardan en el servidor. */
export const ScenariosForm = ({ enabled }: { enabled: boolean }) => {
  const { can } = useSession();
  const scenarios = useResource(RESOURCE.scenarios, (signal) => fetchScenarios(signal), enabled);
  // Las banderas del catálogo solo sirven para elegir qué forzar; sin permiso de lectura el formulario sigue funcionando.
  const flags = useResource(RESOURCE.flagKeys, (signal) => fetchFlagKeys(signal), enabled && can('flags:read'));
  const [saved, setSaved] = useState(false);

  return (
    <section aria-labelledby="sandbox-scenarios-title" className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <h2 id="sandbox-scenarios-title" className="text-base font-semibold">
        {t('sandbox.scenarios.title')}
      </h2>
      <p className="text-sm text-[var(--color-text-muted)]">{t('sandbox.scenarios.description')}</p>
      <p role="status" aria-live="polite" className={saved ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {saved ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {saved ? t('sandbox.scenarios.saved') : ''}
      </p>
      {scenarios.isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-[16rem] rounded-xl" />
        </LoadingRegion>
      ) : null}
      {scenarios.error !== null && !scenarios.isLoading ? <ErrorState error={scenarios.error} title={t('sandbox.scenarios.loadErrorTitle')} onRetry={scenarios.refresh} /> : null}
      {scenarios.data ? (
        <ScenariosEditor
          key={JSON.stringify(scenarios.data)}
          initial={scenarios.data}
          flagKeys={flags.data ?? []}
          canUse={can('sandbox:use')}
          onSaved={(next) => {
            scenarios.apply(next);
            setSaved(true);
          }}
        />
      ) : null}
    </section>
  );
};
