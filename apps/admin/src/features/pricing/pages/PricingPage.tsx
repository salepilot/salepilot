import { useCallback, useState } from 'react';
import { Button, EmptyState, FormField, Icon, Input, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError, classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource, type MutationState } from '@/shared/hooks';
import { formatDateTime, formatNumber, t } from '@/shared/i18n';
import { RESOURCE, VERSION_CONFLICT_CODE } from '@/shared/lib';
import { ErrorState, LoadingRegion, ReasonDialog } from '@/shared/ui';
import { fetchPricing, PLAN_IDS, savePricing, type PaidPlanId, type Pricing, type PricingInput } from '../api/pricingApi';

type Draft = {
  plans: Record<PaidPlanId, { launch: string; regular: string }>;
  launchMonths: string;
  annual: string;
};

const draftOf = (pricing: Pricing): Draft => {
  const byId = (id: PaidPlanId) => pricing.plans.find((plan) => plan.planId === id);
  const one = (id: PaidPlanId) => ({ launch: String(byId(id)?.launchPriceCopMonth ?? 0), regular: String(byId(id)?.regularPriceCopMonth ?? 0) });
  return { plans: { plan_pro: one('plan_pro'), plan_business: one('plan_business') }, launchMonths: String(pricing.launchMonths), annual: String(pricing.annualDiscountPercent) };
};

const toInput = (draft: Draft): Omit<PricingInput, 'reason'> => ({
  plans: PLAN_IDS.map((planId) => ({ planId, launchPriceCopMonth: Number(draft.plans[planId].launch), regularPriceCopMonth: Number(draft.plans[planId].regular) })),
  launchMonths: Number(draft.launchMonths),
  annualDiscountPercent: Number(draft.annual),
});

const isIntIn = (value: string, min: number, max: number): boolean => value.trim() !== '' && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;

/** Claves de los errores por campo (identificadores, no texto visible). */
const PROBLEM_KEY = { launchMonths: 'launchMonths', annual: 'annual' } as const;
const PRICE_MIN = 10_000;
const PRICE_MAX = 10_000_000;

const PricingEditor = ({ pricing, canWrite, onSaved, onReload }: { pricing: Pricing; canWrite: boolean; onSaved: (next: Pricing) => void; onReload: () => void }) => {
  const [draft, setDraft] = useState<Draft>(() => draftOf(pricing));
  const [open, setOpen] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(pricing));

  const problems: Record<string, string | undefined> = {};
  for (const planId of PLAN_IDS) {
    const { launch, regular } = draft.plans[planId];
    if (!isIntIn(launch, PRICE_MIN, PRICE_MAX)) problems[`${planId}.launch`] = t('pricing.errors.price', { min: formatNumber(PRICE_MIN), max: formatNumber(PRICE_MAX) });
    if (!isIntIn(regular, PRICE_MIN, PRICE_MAX)) problems[`${planId}.regular`] = t('pricing.errors.price', { min: formatNumber(PRICE_MIN), max: formatNumber(PRICE_MAX) });
    if (!problems[`${planId}.launch`] && !problems[`${planId}.regular`] && Number(launch) > Number(regular)) problems[`${planId}.launch`] = t('pricing.errors.launchAboveRegular');
  }
  if (!isIntIn(draft.launchMonths, 0, 12)) problems[PROBLEM_KEY.launchMonths] = t('pricing.errors.launchMonths');
  if (!isIntIn(draft.annual, 0, 50)) problems[PROBLEM_KEY.annual] = t('pricing.errors.annual');
  const valid = Object.values(problems).every((problem) => problem === undefined);

  const run = useCallback((input: PricingInput, key: string) => savePricing(input, pricing.version, key), [pricing.version]);
  const base = useMutation(run, (next: Pricing) => {
    setOpen(false);
    onSaved(next);
  });
  const mutation: MutationState<string> = { ...base, submit: (reason) => base.submit({ ...toInput(draft), reason }) };
  const conflict = base.error instanceof ApiError && base.error.status === 409 && base.error.code === VERSION_CONFLICT_CODE;

  const field = (key: string, label: string, value: string, onChange: (next: string) => void, hint?: string) => (
    <FormField label={label} error={problems[key]} hint={hint}>
      <Input type="number" inputMode="numeric" value={value} disabled={!canWrite} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid && dirty) setOpen(true);
      }}
    >
      <div className={RESPONSIVE_GRID.form}>
        {PLAN_IDS.map((planId) => {
          const name = pricing.plans.find((plan) => plan.planId === planId)?.name ?? planId;
          return (
            <fieldset key={planId} className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
              <legend className="px-1 text-base font-semibold">{name}</legend>
              {field(`${planId}.launch`, t('pricing.launchPrice'), draft.plans[planId].launch, (next) => setDraft({ ...draft, plans: { ...draft.plans, [planId]: { ...draft.plans[planId], launch: next } } }), t('pricing.launchPriceHint'))}
              {field(`${planId}.regular`, t('pricing.regularPrice'), draft.plans[planId].regular, (next) => setDraft({ ...draft, plans: { ...draft.plans, [planId]: { ...draft.plans[planId], regular: next } } }), t('pricing.regularPriceHint'))}
            </fieldset>
          );
        })}
      </div>
      <fieldset className={`${RESPONSIVE_GRID.form} rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4`}>
        <legend className="px-1 text-base font-semibold">{t('pricing.terms')}</legend>
        {field(PROBLEM_KEY.launchMonths, t('pricing.launchMonths'), draft.launchMonths, (next) => setDraft({ ...draft, launchMonths: next }), t('pricing.launchMonthsHint'))}
        {field(PROBLEM_KEY.annual, t('pricing.annualDiscount'), draft.annual, (next) => setDraft({ ...draft, annual: next }), t('pricing.annualDiscountHint'))}
      </fieldset>
      <p className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
        <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
        {t('pricing.note')}
      </p>
      {canWrite ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={!dirty} onClick={() => { setDraft(draftOf(pricing)); base.reset(); }}>
            <Icon name="Undo2" size="sm" />
            {t('pricing.discard')}
          </Button>
          <Button type="submit" disabled={!dirty || !valid}>
            <Icon name="Save" size="sm" />
            {t('pricing.save')}
          </Button>
        </div>
      ) : null}
      <ReasonDialog
        open={open}
        onClose={() => setOpen(false)}
        critical
        title={t('pricing.confirmTitle')}
        description={t('pricing.confirmDescription')}
        confirmLabel={t('pricing.confirm')}
        confirmIcon="Save"
        mutation={mutation}
        conflict={
          conflict ? (
            <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
              <p className="font-semibold">{t('pricing.conflict.title')}</p>
              <p>{t('pricing.conflict.body')}</p>
              <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => { setOpen(false); onReload(); }}>
                <Icon name="RefreshCw" size="sm" />
                {t('pricing.conflict.reload')}
              </Button>
            </div>
          ) : undefined
        }
      />
    </form>
  );
};

/**
 * Precios (patrón 1F «formulario de configuración»): precio de lanzamiento y regular de Pro y Business, meses de lanzamiento
 * y descuento anual. Leer exige `billing:read`; cambiar, `billing:write` (solo SUPER_ADMIN), con motivo y versión.
 */
const PricingPage = () => {
  usePageTitle('routeTitles.pricing');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('billing:read');
  const { data, error, isLoading, isRefreshing, refresh, apply } = useResource(RESOURCE.pricing, (signal) => fetchPricing(signal), canRead);
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.pricing')} description={data?.updatedAt ? t('pricing.subtitleUpdated', { at: formatDateTime(data.updatedAt) }) : t('pricing.subtitle')} />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      {forbidden ? <EmptyState title={t('pricing.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-[26rem] rounded-2xl" />
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('pricing.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data ? (
        <PricingEditor
          key={data.version}
          pricing={data}
          canWrite={can('billing:write')}
          onSaved={(next) => {
            apply(next);
            setNotice(t('pricing.saved'));
          }}
          onReload={refresh}
        />
      ) : null}
    </div>
  );
};

export default PricingPage;
