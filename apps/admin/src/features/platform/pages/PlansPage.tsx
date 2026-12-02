import { useCallback, useRef, useState } from 'react';
import { Button, EmptyState, FormField, Icon, Input, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError, classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource, type MutationState } from '@/shared/hooks';
import { formatDateTime, formatNumber, t } from '@/shared/i18n';
import { RESOURCE, VERSION_CONFLICT_CODE } from '@/shared/lib';
import { ErrorState, LoadingRegion, ReasonDialog, Switch } from '@/shared/ui';
import { fetchPlans, impactSchema, PLAN_IDS, savePlans, type PlanId, type PlanImpact, type Plans, type PlansInput } from '../api/platformApi';
import { FEATURE_LABEL_KEYS, LIMIT_LABEL_KEYS } from '@/shared/lib/planLabels';

const MAX_LIMIT = 1_000_000_000;
const IMPACT_CODE = 'plan_change_impacts_tenants';

interface Draft {
  limits: Record<PlanId, Record<string, string>>;
  features: Record<PlanId, Record<string, boolean>>;
}

const labelOf = (map: Readonly<Record<string, Parameters<typeof t>[0]>>, key: string): string => {
  const textKey = map[key];
  return textKey ? t(textKey) : key;
};
const planName = (planId: PlanId): string => t(`plans.planNames.${planId}`);

const draftOf = (plans: Plans): Draft => {
  const find = (planId: PlanId) => plans.plans.find((plan) => plan.planId === planId);
  const limitsOf = (planId: PlanId): Record<string, string> => Object.fromEntries(Object.entries(find(planId)?.limits ?? {}).map(([key, value]) => [key, String(value)]));
  const featuresOf = (planId: PlanId): Record<string, boolean> => ({ ...(find(planId)?.features ?? {}) });
  return {
    limits: { plan_free: limitsOf('plan_free'), plan_pro: limitsOf('plan_pro'), plan_business: limitsOf('plan_business') },
    features: { plan_free: featuresOf('plan_free'), plan_pro: featuresOf('plan_pro'), plan_business: featuresOf('plan_business') },
  };
};

const toInput = (draft: Draft): Omit<PlansInput, 'reason'> => ({
  plans: PLAN_IDS.map((planId) => ({
    planId,
    limits: Object.fromEntries(Object.entries(draft.limits[planId]).map(([key, value]) => [key, Number(value)])),
    features: { ...draft.features[planId] },
  })),
});

const isLimit = (value: string): boolean => value.trim() !== '' && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= MAX_LIMIT;

/** Mismas reglas que el servidor (que decide siempre): enteros, puestos ≥ 1, Gratuito ≤ Pro ≤ Business y funciones de Pro dentro de Business. */
const problemsOf = (draft: Draft): Record<string, string> => {
  const problems: Record<string, string> = {};
  const keys = Object.keys(draft.limits.plan_free);
  for (const planId of PLAN_IDS) {
    for (const key of keys) {
      const value = draft.limits[planId][key] ?? '';
      if (!isLimit(value)) problems[`${planId}.${key}`] = t('plans.errors.integer', { max: formatNumber(MAX_LIMIT) });
      else if (key === 'seats' && Number(value) < 1) problems[`${planId}.${key}`] = t('plans.errors.minimumOne');
    }
  }
  for (const key of keys) {
    const [free, pro, business] = PLAN_IDS.map((planId) => Number(draft.limits[planId][key] ?? 0));
    if (problems[`plan_pro.${key}`] === undefined && problems[`plan_business.${key}`] === undefined && (pro ?? 0) > (business ?? 0)) problems[`plan_pro.${key}`] = t('plans.errors.order');
    else if (problems[`plan_free.${key}`] === undefined && problems[`plan_pro.${key}`] === undefined && (free ?? 0) > (pro ?? 0)) problems[`plan_free.${key}`] = t('plans.errors.order');
  }
  for (const key of Object.keys(draft.features.plan_free)) {
    if (draft.features.plan_pro[key] === true && draft.features.plan_business[key] !== true) problems[`plan_business.feature.${key}`] = t('plans.errors.feature');
  }
  return problems;
};

const impactLine = (impact: PlanImpact): string =>
  impact.kind === 'limit'
    ? t('plans.impact.limit', { plan: planName(impact.planId), name: labelOf(LIMIT_LABEL_KEYS, impact.key), from: String(impact.from), to: String(impact.to), count: impact.affectedTenants })
    : t('plans.impact.feature', { plan: planName(impact.planId), name: labelOf(FEATURE_LABEL_KEYS, impact.key), count: impact.affectedTenants });

const PlansEditor = ({ plans, canWrite, onSaved, onReload }: { plans: Plans; canWrite: boolean; onSaved: (next: Plans) => void; onReload: () => void }) => {
  const [draft, setDraft] = useState<Draft>(() => draftOf(plans));
  const [open, setOpen] = useState(false);
  const lastReason = useRef('');
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(plans));
  const problems = problemsOf(draft);
  const valid = Object.keys(problems).length === 0;

  const run = useCallback((input: PlansInput, key: string) => savePlans(input, plans.version, key), [plans.version]);
  const base = useMutation(run, (next: Plans) => {
    setOpen(false);
    onSaved(next);
  });
  const mutation: MutationState<string> = {
    ...base,
    submit: (reason) => {
      lastReason.current = reason;
      base.submit({ ...toInput(draft), reason });
    },
  };
  const failure = base.error instanceof ApiError ? base.error : null;
  const conflict = failure?.status === 409 && failure.code === VERSION_CONFLICT_CODE;
  const impacts = failure?.status === 409 && failure.code === IMPACT_CODE ? impactSchema.safeParse(Reflect.get(Object(failure.details), 'impacts')) : null;

  const limitKeys = Object.keys(draft.limits.plan_free);
  const featureKeys = Object.keys(draft.features.plan_free);

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && dirty) setOpen(true);
      }}
    >
      <div className={RESPONSIVE_GRID.plans}>
        {PLAN_IDS.map((planId) => (
          <fieldset key={planId} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
            <legend className="px-1 text-base font-semibold">{planName(planId)}</legend>
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-[var(--color-text-muted)]">{t('plans.limitsTitle')}</h3>
              {limitKeys.map((key) => (
                <FormField key={key} label={labelOf(LIMIT_LABEL_KEYS, key)} error={problems[`${planId}.${key}`]}>
                  <Input
                    type="number"
                    inputMode="numeric"
                    value={draft.limits[planId][key] ?? ''}
                    disabled={!canWrite}
                    onChange={(event) => setDraft({ ...draft, limits: { ...draft.limits, [planId]: { ...draft.limits[planId], [key]: event.target.value } } })}
                  />
                </FormField>
              ))}
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold text-[var(--color-text-muted)]">{t('plans.featuresTitle')}</h3>
              {featureKeys.map((key) => (
                <div key={key}>
                  <Switch
                    label={labelOf(FEATURE_LABEL_KEYS, key)}
                    checked={draft.features[planId][key] === true}
                    disabled={!canWrite}
                    onChange={(next) => setDraft({ ...draft, features: { ...draft.features, [planId]: { ...draft.features[planId], [key]: next } } })}
                  />
                  {problems[`${planId}.feature.${key}`] ? <p className="text-xs text-[var(--color-danger)]">{problems[`${planId}.feature.${key}`]}</p> : null}
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <p className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
        <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
        {t('plans.note')}
      </p>
      {canWrite ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={!dirty} onClick={() => { setDraft(draftOf(plans)); base.reset(); }}>
            <Icon name="Undo2" size="sm" />
            {t('plans.discard')}
          </Button>
          <Button type="submit" disabled={!dirty || !valid}>
            <Icon name="Save" size="sm" />
            {t('plans.save')}
          </Button>
        </div>
      ) : null}
      <ReasonDialog
        open={open}
        onClose={() => { setOpen(false); base.reset(); }}
        critical
        title={t('plans.confirmTitle')}
        description={t('plans.confirmDescription')}
        confirmLabel={t('plans.confirm')}
        confirmIcon="Save"
        mutation={mutation}
        conflict={
          conflict ? (
            <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
              <p className="font-semibold">{t('plans.conflict.title')}</p>
              <p>{t('plans.conflict.body')}</p>
              <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => { setOpen(false); onReload(); }}>
                <Icon name="RefreshCw" size="sm" />
                {t('plans.conflict.reload')}
              </Button>
            </div>
          ) : impacts?.success ? (
            <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
              <p className="font-semibold">{t('plans.impact.title')}</p>
              <p>{t('plans.impact.body')}</p>
              <ul className="list-disc pl-5">
                {impacts.data.map((impact) => (
                  <li key={`${impact.planId}.${impact.key}`}>{impactLine(impact)}</li>
                ))}
              </ul>
              <Button type="button" variant="danger" size="sm" className="self-start" disabled={base.isPending} onClick={() => base.submit({ ...toInput(draft), reason: lastReason.current, acknowledgeImpact: true })}>
                <Icon name="Save" size="sm" />
                {t('plans.impact.confirm')}
              </Button>
            </div>
          ) : undefined
        }
      />
    </form>
  );
};

/**
 * Planes y límites (patrón 1F «formulario de configuración»): cupos y funciones de Gratuito, Pro y Business. Leer exige
 * `billing:read`; cambiar, `plans:write` (solo SUPER_ADMIN), con motivo, versión y confirmación del impacto en negocios.
 */
const PlansPage = () => {
  usePageTitle('routeTitles.plans');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('billing:read');
  const { data, error, isLoading, isRefreshing, refresh, apply } = useResource(RESOURCE.plans, (signal) => fetchPlans(signal), canRead);
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.plans')} description={data?.updatedAt ? t('plans.subtitleUpdated', { at: formatDateTime(data.updatedAt) }) : t('plans.subtitle')} />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      {forbidden ? <EmptyState title={t('plans.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-[40rem] rounded-2xl" />
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('plans.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data ? (
        <PlansEditor
          key={data.version}
          plans={data}
          canWrite={can('plans:write')}
          onSaved={(next) => {
            apply(next);
            setNotice(t('plans.saved'));
          }}
          onReload={refresh}
        />
      ) : null}
    </div>
  );
};

export default PlansPage;
