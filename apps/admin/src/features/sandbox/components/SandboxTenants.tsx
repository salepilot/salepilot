import { useCallback, useState } from 'react';
import { Button, FormField, Icon, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError } from '@/shared/api';
import { useMutation, useResource, type MutationState } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { ErrorState, LoadingRegion, Pill, ReasonDialog, SELECT_CLASSES } from '@/shared/ui';
import { fetchSandboxTenants, forceSandboxState, labelSandboxTenant, resetSandboxTenant, SANDBOX_STATES, type SandboxState, type SandboxTenant } from '../api/sandboxApi';
import { fetchTenantOptions } from '../api/tenantOptionsApi';

type Action =
  | { kind: 'state'; tenant: SandboxTenant; state: SandboxState }
  | { kind: 'reset'; tenant: SandboxTenant }
  | { kind: 'release'; tenant: SandboxTenant }
  | { kind: 'label'; tenantId: string }
  | null;

const pickState = (value: string): SandboxState => SANDBOX_STATES.find((state) => state === value) ?? 'trial';

/**
 * Negocios de pruebas: forzar el estado de la suscripción, restablecer y etiquetar. Sustituye al panel de escenarios del panel
 * de negocio (pestañas Plan y Datos) con cambios reales en el servidor, solo sobre negocios etiquetados. Forzar y restablecer
 * exigen `sandbox:use`; etiquetar y liberar, `sandbox:manage` (solo SUPER_ADMIN).
 */
export const SandboxTenants = () => {
  const { can } = useSession();
  const list = useResource(RESOURCE.sandboxTenants, (signal) => fetchSandboxTenants(signal));
  const options = useResource(`${RESOURCE.tenantOptions}-sandbox`, (signal) => fetchTenantOptions(signal), can('sandbox:manage') && can('tenant:read'));
  const [drafts, setDrafts] = useState<Record<string, SandboxState>>({});
  const [action, setAction] = useState<Action>(null);
  const [toLabel, setToLabel] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const run = useCallback(
    (input: { action: NonNullable<Action>; reason: string }, key: string) => {
      const { action: current, reason } = input;
      switch (current.kind) {
        case 'state':
          return forceSandboxState(current.tenant.tenantId, { state: current.state, reason }, key);
        case 'reset':
          return resetSandboxTenant(current.tenant.tenantId, reason, key);
        case 'release':
          return labelSandboxTenant(current.tenant.tenantId, { sandbox: false, reason }, key);
        default:
          return labelSandboxTenant(current.tenantId, { sandbox: true, reason }, key);
      }
    },
    [],
  );
  const mutation = useMutation(run, (_result, input) => {
    setAction(null);
    setToLabel('');
    setNotice(
      input.action.kind === 'state' ? t('sandbox.tenants.applied') : input.action.kind === 'reset' ? t('sandbox.tenants.resetDone') : input.action.kind === 'release' ? t('sandbox.tenants.released') : t('sandbox.tenants.labeled'),
    );
    list.refresh();
  });
  const reasonMutation: MutationState<string> = { ...mutation, submit: (reason) => action && mutation.submit({ action, reason }) };
  const failure = mutation.error instanceof ApiError ? mutation.error : null;
  const stateMessage = failure?.code === 'subscription_managed_by_gateway' ? t('sandbox.tenants.errors.gateway') : failure?.code === 'not_sandbox_tenant' ? t('sandbox.tenants.errors.notSandbox') : null;
  const dialog = {
    state: { title: t('sandbox.tenants.applyTitle'), description: t('sandbox.tenants.applyDescription'), icon: 'Save' as const },
    reset: { title: t('sandbox.tenants.resetTitle'), description: t('sandbox.tenants.resetDescription'), icon: 'Undo2' as const },
    release: { title: t('sandbox.tenants.releaseTitle'), description: t('sandbox.tenants.releaseDescription'), icon: 'LockOpen' as const },
    label: { title: t('sandbox.tenants.labelTitle'), description: t('sandbox.tenants.labelDescription'), icon: 'Check' as const },
  };
  const shown = action ? dialog[action.kind] : dialog.state;

  return (
    <section aria-labelledby="sandbox-tenants-title" className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <h2 id="sandbox-tenants-title" className="text-base font-semibold">
        {t('sandbox.tenants.title')}
      </h2>
      <p className="text-sm text-[var(--color-text-muted)]">{t('sandbox.tenants.description')}</p>
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      {list.isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-24 rounded-xl" />
        </LoadingRegion>
      ) : null}
      {list.error !== null && !list.isLoading ? <ErrorState error={list.error} title={t('sandbox.tenants.loadErrorTitle')} onRetry={list.refresh} /> : null}
      {list.data && list.data.length === 0 ? <p className="rounded-xl border border-dashed border-[var(--color-border)] p-4 text-sm text-[var(--color-text-muted)]">{t('sandbox.tenants.empty')}</p> : null}
      {list.data && list.data.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {list.data.map((tenant) => {
            const chosen = drafts[tenant.tenantId] ?? tenant.state;
            return (
              <li key={tenant.tenantId} className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--color-border)] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 break-words text-sm font-semibold">{tenant.name}</span>
                  <Pill tone="info" icon="FlaskConical">
                    {t(`sandbox.tenants.state.${tenant.state}`)}
                  </Pill>
                </div>
                {can('sandbox:use') ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1">
                      <FormField label={t('sandbox.tenants.stateLabel')}>
                        <select className={SELECT_CLASSES} value={chosen} onChange={(event) => setDrafts({ ...drafts, [tenant.tenantId]: pickState(event.target.value) })}>
                          {SANDBOX_STATES.map((state) => (
                            <option key={state} value={state}>
                              {t(`sandbox.tenants.state.${state}`)}
                            </option>
                          ))}
                        </select>
                      </FormField>
                    </div>
                    <Button type="button" disabled={chosen === tenant.state} onClick={() => { mutation.reset(); setAction({ kind: 'state', tenant, state: chosen }); }}>
                      <Icon name="Save" size="sm" />
                      {t('sandbox.tenants.apply')}
                    </Button>
                    <Button type="button" variant="outline" onClick={() => { mutation.reset(); setAction({ kind: 'reset', tenant }); }}>
                      <Icon name="Undo2" size="sm" />
                      {t('sandbox.tenants.reset')}
                    </Button>
                    {can('sandbox:manage') ? (
                      <Button type="button" variant="outline" onClick={() => { mutation.reset(); setAction({ kind: 'release', tenant }); }}>
                        <Icon name="LockOpen" size="sm" />
                        {t('sandbox.tenants.release')}
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {can('sandbox:manage') ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <FormField label={t('sandbox.tenants.label')}>
              <select className={SELECT_CLASSES} value={toLabel} onChange={(event) => setToLabel(event.target.value)}>
                <option value="">{t('platform.tenantPlaceholder')}</option>
                {(options.data ?? []).filter((tenant) => !(list.data ?? []).some((item) => item.tenantId === tenant.id)).map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <Button type="button" disabled={toLabel === ''} onClick={() => { mutation.reset(); setAction({ kind: 'label', tenantId: toLabel }); }}>
            <Icon name="Check" size="sm" />
            {t('sandbox.tenants.confirm')}
          </Button>
        </div>
      ) : null}
      <ReasonDialog
        open={action !== null}
        onClose={() => setAction(null)}
        critical={action?.kind === 'reset' || action?.kind === 'release'}
        title={shown.title}
        description={shown.description}
        confirmLabel={t('sandbox.tenants.confirm')}
        confirmIcon={shown.icon}
        mutation={reasonMutation}
        conflict={stateMessage ? <p role="alert" className="text-sm text-[var(--color-warning-text)]">{stateMessage}</p> : undefined}
      />
    </section>
  );
};
