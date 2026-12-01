import { useCallback, useState } from 'react';
import { Button, FormField, Icon, IconButton, Input } from '@salepilot/ui';
import { ApiError } from '@/shared/api';
import { useMutation } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { VERSION_CONFLICT_CODE } from '@/shared/lib';
import { ErrorState, SELECT_CLASSES, Switch } from '@/shared/ui';
import { saveFlag, type Flag, type FlagOverride } from '../api/flagsApi';
import { FLAG_MAX_OVERRIDES, FLAG_SEGMENTS, SCOPE_SEGMENT, SCOPE_TENANT } from '../lib/flags.constants';

export interface FlagCardProps {
  flag: Flag;
  canWrite: boolean;
  /** El servidor respondió 409: se ofrece recargar y descartar lo editado. */
  onReload: () => void;
  onSaved: (flag: Flag) => void;
}

const sameOverrides = (left: readonly FlagOverride[], right: readonly FlagOverride[]): boolean =>
  left.length === right.length &&
  left.every((item, index) => {
    const other = right[index];
    return other !== undefined && item.enabled === other.enabled && item.scope.kind === other.scope.kind && item.scope.id === other.scope.id;
  });

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Una bandera: interruptor global, excepciones por negocio o segmento y «Guardar». Se edita un borrador local y solo se
 * envía al guardar, con la versión que se vio (`If-Match`): si otra persona la cambió, se avisa y se recarga sin pisarla.
 */
export const FlagCard = ({ flag, canWrite, onReload, onSaved }: FlagCardProps) => {
  const [enabled, setEnabled] = useState(flag.enabled);
  const [overrides, setOverrides] = useState<FlagOverride[]>(flag.overrides);
  const dirty = enabled !== flag.enabled || !sameOverrides(overrides, flag.overrides);
  /** Lo que se envía es la entrada de la mutación: si se edita tras un fallo, el intento nuevo lleva otra clave de idempotencia. */
  const payload = { enabled, overrides };
  const run = useCallback(
    (input: { enabled: boolean; overrides: FlagOverride[] }, key: string) => saveFlag({ key: flag.key, version: flag.version, ...input }, key),
    [flag.key, flag.version],
  );
  const mutation = useMutation(run, onSaved);
  const conflict = mutation.error instanceof ApiError && mutation.error.status === 409 && mutation.error.code === VERSION_CONFLICT_CODE;
  const invalidOverride = overrides.some((override) => !ID_PATTERN.test(override.scope.id));

  const patch = (index: number, next: FlagOverride): void => setOverrides((current) => current.map((item, position) => (position === index ? next : item)));

  return (
    <li className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
      <div className="min-w-0">
        <h2 className="break-all font-mono text-sm font-semibold text-[var(--color-text)]">{flag.key}</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">{flag.description}</p>
        {flag.updatedAt ? <p className="mt-1 text-xs text-[var(--color-text-subtle)]">{t('flags.updatedAt', { at: formatDateTime(flag.updatedAt) })}</p> : null}
      </div>
      <Switch label={t('flags.global')} description={enabled ? t('flags.globalOn') : t('flags.globalOff')} checked={enabled} onChange={setEnabled} disabled={!canWrite || mutation.isPending} />

      <section aria-label={t('flags.overrides.title', { key: flag.key })} className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">{t('flags.overrides.heading')}</h3>
        {overrides.length === 0 ? <p className="text-sm text-[var(--color-text-muted)]">{t('flags.overrides.none')}</p> : null}
        {overrides.map((override, index) => (
          <div key={`${override.scope.kind}:${index}`} className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] p-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <FormField label={t('flags.overrides.kind')}>
                <select
                  className={SELECT_CLASSES}
                  value={override.scope.kind}
                  disabled={!canWrite || mutation.isPending}
                  onChange={(event) => patch(index, { ...override, scope: { kind: event.target.value === 'segment' ? 'segment' : 'tenant', id: '' } })}
                >
                  <option value={SCOPE_TENANT}>{t('flags.overrides.tenant')}</option>
                  <option value={SCOPE_SEGMENT}>{t('flags.overrides.segment')}</option>
                </select>
              </FormField>
              <FormField
                label={override.scope.kind === 'segment' ? t('flags.overrides.segmentId') : t('flags.overrides.tenantId')}
                error={override.scope.id !== '' && !ID_PATTERN.test(override.scope.id) ? t('flags.overrides.idInvalid') : undefined}
              >
                {override.scope.kind === 'segment' ? (
                  <select className={SELECT_CLASSES} value={override.scope.id} disabled={!canWrite || mutation.isPending} onChange={(event) => patch(index, { ...override, scope: { kind: 'segment', id: event.target.value } })}>
                    <option value="">{t('flags.overrides.chooseSegment')}</option>
                    {FLAG_SEGMENTS.map((segment) => (
                      <option key={segment} value={segment}>
                        {segment}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input value={override.scope.id} maxLength={64} autoComplete="off" disabled={!canWrite || mutation.isPending} onChange={(event) => patch(index, { ...override, scope: { kind: 'tenant', id: event.target.value.trim() } })} />
                )}
              </FormField>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Switch label={t('flags.overrides.enabled')} checked={override.enabled} onChange={(next) => patch(index, { ...override, enabled: next })} disabled={!canWrite || mutation.isPending} />
              {canWrite ? (
                <IconButton
                  aria-label={t('flags.overrides.remove')}
                  variant="outline"
                  size="sm"
                  disabled={mutation.isPending}
                  icon={<Icon name="Trash2" size="sm" />}
                  onClick={() => setOverrides((current) => current.filter((_, position) => position !== index))}
                />
              ) : null}
            </div>
          </div>
        ))}
        {canWrite && overrides.length < FLAG_MAX_OVERRIDES ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            disabled={mutation.isPending}
            onClick={() => setOverrides((current) => [...current, { scope: { kind: 'tenant', id: '' }, enabled: !enabled }])}
          >
            <Icon name="Plus" size="sm" />
            {t('flags.overrides.add')}
          </Button>
        ) : null}
      </section>

      {conflict ? (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <p className="font-semibold">{t('flags.conflict.title')}</p>
          <p>{t('flags.conflict.body')}</p>
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={onReload}>
            <Icon name="RefreshCw" size="sm" />
            {t('flags.conflict.reload')}
          </Button>
        </div>
      ) : mutation.error !== null ? (
        <ErrorState error={mutation.error} title={t('flags.saveErrorTitle')} onRetry={() => mutation.submit(payload)} />
      ) : null}

      {canWrite ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || mutation.isPending}
            onClick={() => {
              setEnabled(flag.enabled);
              setOverrides(flag.overrides);
              mutation.reset();
            }}
          >
            <Icon name="Undo2" size="sm" />
            {t('flags.discard')}
          </Button>
          <Button type="button" disabled={!dirty || invalidOverride || mutation.isPending || conflict} isLoading={mutation.isPending} onClick={() => mutation.submit(payload)}>
            <Icon name="Save" size="sm" />
            {mutation.isPending ? t('reason.submitting') : t('flags.save')}
          </Button>
        </div>
      ) : null}
    </li>
  );
};
