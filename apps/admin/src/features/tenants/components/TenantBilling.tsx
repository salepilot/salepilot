import { useCallback, useState } from 'react';
import { Button, FormField, Icon, Input, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError } from '@/shared/api';
import { useMutation, useResource, type MutationState } from '@/shared/hooks';
import { formatDateTime, formatNumber, t, type TranslationKey } from '@/shared/i18n';
import { fromBogotaInput, toBogotaInput } from '@/shared/lib/bogotaDate';
import { ErrorState, Fact, LoadingRegion, ReasonDialog, SELECT_CLASSES } from '@/shared/ui';
import { extendTrial, fetchTenantBilling, grantQuota, LIMIT_KEYS, revokeQuota, setPlan, type LimitKey, type TenantBilling as Billing } from '../api/billingApi';

/** Las claves del contrato llevan puntos (`booking.professionals`): se traducen por un mapa, no por una ruta del catálogo. */
const LIMIT_LABELS: Record<LimitKey, TranslationKey> = {
  messages_month: 'tenantBilling.limits.messages_month',
  channels: 'tenantBilling.limits.channels',
  seats: 'tenantBilling.limits.seats',
  connectors: 'tenantBilling.limits.connectors',
  ai_tokens: 'tenantBilling.limits.ai_tokens',
  import_rows_per_job: 'tenantBilling.limits.import_rows_per_job',
  bookings_month: 'tenantBilling.limits.bookings_month',
  'booking.professionals': 'tenantBilling.limits.bookingProfessionals',
};
const limitLabel = (key: LimitKey): string => t(LIMIT_LABELS[key]);

type Action = { kind: 'trial' } | { kind: 'plan' } | { kind: 'grant' } | { kind: 'revoke'; grantId: string } | null;

const PLAN_OPTIONS = ['pro', 'business'] as const;
const pickPlan = (value: string): (typeof PLAN_OPTIONS)[number] => PLAN_OPTIONS.find((option) => option === value) ?? 'pro';
const pickLimit = (value: string): LimitKey => LIMIT_KEYS.find((option) => option === value) ?? 'seats';
const DAY_MS = 86_400_000;

/** Código de error del servidor → texto propio (nunca el mensaje crudo). */
const specificMessage = (error: unknown): string | null => {
  if (!(error instanceof ApiError)) return null;
  if (error.code === 'trial_not_extendable') return t('tenantBilling.errors.trialNotExtendable');
  if (error.code === 'subscription_managed_by_gateway') return t('tenantBilling.errors.gateway');
  if (error.code === 'grant_not_active') return t('tenantBilling.errors.grantNotActive');
  return null;
};

const Notice = ({ message }: { message: string | null }) =>
  message ? (
    <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
      <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
      {message}
    </p>
  ) : null;

const ActionDialog = ({ action, tenantId, billing, onClose, onDone }: { action: Action; tenantId: string; billing: Billing; onClose: () => void; onDone: (next: Billing) => void }) => {
  const [days, setDays] = useState('7');
  const [plan, setPlanValue] = useState<(typeof PLAN_OPTIONS)[number]>('pro');
  const [periodDays, setPeriodDays] = useState('30');
  const [limitKey, setLimitKey] = useState<LimitKey>('seats');
  const [extra, setExtra] = useState('5');
  const [until, setUntil] = useState(() => toBogotaInput(new Date(Date.now() + 30 * DAY_MS).toISOString()));

  const run = useCallback(
    (input: { reason: string; kind: string; days: number; plan: 'pro' | 'business'; periodDays: number; limitKey: LimitKey; extra: number; expiresAt: string; grantId: string }, key: string) => {
      switch (input.kind) {
        case 'trial':
          return extendTrial(tenantId, { days: input.days, reason: input.reason }, key);
        case 'plan':
          return setPlan(tenantId, { plan: input.plan, periodDays: input.periodDays, reason: input.reason }, key);
        case 'grant':
          return grantQuota(tenantId, { limitKey: input.limitKey, extra: input.extra, expiresAt: input.expiresAt, reason: input.reason }, key);
        default:
          return revokeQuota(tenantId, input.grantId, input.reason, key);
      }
    },
    [tenantId],
  );
  const base = useMutation(run, onDone);
  const kind = action?.kind ?? 'trial';
  const untilIso = fromBogotaInput(until);
  const valid =
    kind === 'trial'
      ? Number.isInteger(Number(days)) && Number(days) >= 1 && Number(days) <= billing.policy.maxTrialExtensionDays
      : kind === 'plan'
        ? Number.isInteger(Number(periodDays)) && Number(periodDays) >= 1 && Number(periodDays) <= billing.policy.maxManualPeriodDays
        : kind === 'grant'
          ? Number.isInteger(Number(extra)) && Number(extra) >= 1 && untilIso !== null
          : true;
  const mutation: MutationState<string> = {
    ...base,
    submit: (reason) =>
      base.submit({
        reason,
        kind,
        days: Number(days),
        plan,
        periodDays: Number(periodDays),
        limitKey,
        extra: Number(extra),
        expiresAt: untilIso ?? '',
        grantId: action?.kind === 'revoke' ? action.grantId : '',
      }),
  };

  return (
    <ReasonDialog
      open={action !== null}
      onClose={onClose}
      critical
      title={t(`tenantBilling.dialog.${kind}.title`)}
      description={t(`tenantBilling.dialog.${kind}.description`)}
      confirmLabel={t(`tenantBilling.dialog.${kind}.confirm`)}
      confirmIcon="Save"
      extraValid={valid}
      mutation={mutation}
      conflict={base.error !== null && specificMessage(base.error) !== null ? <Notice message={specificMessage(base.error)} /> : undefined}
    >
      {kind === 'trial' ? (
        <FormField label={t('tenantBilling.dialog.trial.days')} hint={t('tenantBilling.dialog.trial.daysHint', { max: billing.policy.maxTrialExtensionDays, used: billing.subscription.trialExtensions, total: billing.policy.maxTrialExtensions })}>
          <Input type="number" inputMode="numeric" min={1} max={billing.policy.maxTrialExtensionDays} value={days} onChange={(event) => setDays(event.target.value)} />
        </FormField>
      ) : null}
      {kind === 'plan' ? (
        <>
          <FormField label={t('tenantBilling.dialog.plan.plan')}>
            <select className={SELECT_CLASSES} value={plan} onChange={(event) => setPlanValue(pickPlan(event.target.value))}>
              {PLAN_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {t(`tenantBilling.plans.${option}`)}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label={t('tenantBilling.dialog.plan.days')} hint={t('tenantBilling.dialog.plan.daysHint', { max: billing.policy.maxManualPeriodDays })}>
            <Input type="number" inputMode="numeric" min={1} max={billing.policy.maxManualPeriodDays} value={periodDays} onChange={(event) => setPeriodDays(event.target.value)} />
          </FormField>
        </>
      ) : null}
      {kind === 'grant' ? (
        <>
          <FormField label={t('tenantBilling.dialog.grant.limit')}>
            <select className={SELECT_CLASSES} value={limitKey} onChange={(event) => setLimitKey(pickLimit(event.target.value))}>
              {LIMIT_KEYS.map((option) => (
                <option key={option} value={option}>
                  {limitLabel(option)}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label={t('tenantBilling.dialog.grant.extra')}>
            <Input type="number" inputMode="numeric" min={1} value={extra} onChange={(event) => setExtra(event.target.value)} />
          </FormField>
          <FormField label={t('tenantBilling.dialog.grant.until')} hint={t('tenantBilling.dialog.grant.untilHint')}>
            <Input type="datetime-local" value={until} onChange={(event) => setUntil(event.target.value)} />
          </FormField>
        </>
      ) : null}
    </ReasonDialog>
  );
};

/**
 * Facturación de un negocio (dentro de su ficha): plan y estado, límites con su consumo y cupos extra, y tres acciones con
 * motivo (extender la prueba, asignar un plan a mano, conceder un cupo extra). Leer exige `billing:read`; las acciones,
 * `billing:write` (solo SUPER_ADMIN). El servidor decide siempre.
 */
export const TenantBilling = ({ tenantId }: { tenantId: string }) => {
  const { can } = useSession();
  const { data, error, isLoading, isRefreshing, refresh, apply } = useResource(`billing:${tenantId}`, (signal) => fetchTenantBilling(tenantId, signal));
  const [action, setAction] = useState<Action>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canWrite = can('billing:write');

  return (
    <section aria-labelledby="tenant-billing-title" className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <h2 id="tenant-billing-title" className="text-base font-semibold">
        {t('tenantBilling.title')}
      </h2>
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      {isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-[14rem] rounded-xl" />
        </LoadingRegion>
      ) : null}
      {error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('tenantBilling.loadErrorTitle')} onRetry={refresh} /> : null}
      {data ? (
        <div aria-busy={isRefreshing} className={`flex flex-col gap-5 ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Fact label={t('tenantBilling.plan')}>
              {t(`tenantBilling.plans.${data.subscription.plan}`)}
              {data.subscription.manual ? ` · ${t('tenantBilling.manual')}` : ''}
            </Fact>
            <Fact label={t('tenantBilling.status')}>{t(`tenantBilling.statuses.${data.subscription.status}`)}</Fact>
            <Fact label={t('tenantBilling.price')}>{data.subscription.priceCop === null ? t('tenantBilling.none') : t('tenantBilling.priceValue', { price: formatNumber(data.subscription.priceCop) })}</Fact>
            {data.subscription.trialEndsAt ? <Fact label={t('tenantBilling.trialEnds')}>{formatDateTime(data.subscription.trialEndsAt)}</Fact> : null}
            {data.subscription.currentPeriodEnd ? <Fact label={t('tenantBilling.periodEnds')}>{formatDateTime(data.subscription.currentPeriodEnd)}</Fact> : null}
            <Fact label={t('tenantBilling.extensions')}>{t('tenantBilling.extensionsValue', { used: data.subscription.trialExtensions, total: data.policy.maxTrialExtensions })}</Fact>
          </dl>

          {canWrite ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAction({ kind: 'trial' })}>
                <Icon name="Clock" size="sm" />
                {t('tenantBilling.actions.trial')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setAction({ kind: 'plan' })}>
                <Icon name="Tag" size="sm" />
                {t('tenantBilling.actions.plan')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setAction({ kind: 'grant' })}>
                <Icon name="Plus" size="sm" />
                {t('tenantBilling.actions.grant')}
              </Button>
            </div>
          ) : null}

          <div>
            <h3 className="mb-2 text-sm font-semibold">{t('tenantBilling.limitsTitle')}</h3>
            <ul className="flex flex-col divide-y divide-[var(--color-border)]">
              {LIMIT_KEYS.map((key) => (
                <li key={key} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm first:pt-0 last:pb-0">
                  <span className="min-w-0 break-words">{limitLabel(key)}</span>
                  <span className="text-[var(--color-text-muted)]">{t('tenantBilling.usageOf', { used: formatNumber(data.usage[key]), limit: formatNumber(data.limits[key]) })}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">{t('tenantBilling.grantsTitle')}</h3>
            {data.grants.length === 0 ? <p className="text-sm text-[var(--color-text-muted)]">{t('tenantBilling.noGrants')}</p> : null}
            <ul className="flex flex-col gap-2">
              {data.grants.map((grant) => (
                <li key={grant.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] p-3 text-sm">
                  <div className="min-w-0">
                    <p className="break-words font-medium">{t('tenantBilling.grantLine', { extra: formatNumber(grant.extra), limit: limitLabel(grant.limitKey) })}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">{grant.active ? t('tenantBilling.grantUntil', { at: formatDateTime(grant.expiresAt) }) : t('tenantBilling.grantInactive')}</p>
                    <p className="break-words text-xs text-[var(--color-text-subtle)]">{t('tenantBilling.grantReason', { reason: grant.reason })}</p>
                  </div>
                  {canWrite && grant.active ? (
                    <Button type="button" variant="outline" size="sm" onClick={() => setAction({ kind: 'revoke', grantId: grant.id })}>
                      <Icon name="X" size="sm" />
                      {t('tenantBilling.revoke')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>

          <ActionDialog
            key={action ? action.kind : 'closed'}
            action={action}
            tenantId={tenantId}
            billing={data}
            onClose={() => setAction(null)}
            onDone={(next) => {
              apply(next);
              setAction(null);
              setNotice(t('tenantBilling.saved'));
            }}
          />
        </div>
      ) : null}
    </section>
  );
};
