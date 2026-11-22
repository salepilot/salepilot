import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EmptyState, Icon, PAGE_WIDTH_CLASSES } from '@salepilot/ui';
import { CP_PATHS } from '@/app/router/routes.constants';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useDynamicPageTitle, useOnlineStatus } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { DetailHeader, ErrorState } from '@/shared/ui';
import { fetchPlans } from '../api/plansApi';
import type { PlanCatalog } from '../api/planSchema';
import { PlanConfirmDialog } from '../components/PlanConfirmDialog';
import { PlanEditorForm } from '../components/PlanEditorForm';
import { PlanEditorSkeleton } from '../components/PlansSkeleton';
import { usePlanSave } from '../hooks/usePlanSave';
import { usePlans } from '../hooks/usePlans';
import { changeFromValues, diffPlan, type PlanDiffLine, type PlanFormValues } from '../lib/planForm';
import { previewPricing, type PricingResult } from '../lib/planPricing';
import { isPlanId } from '../lib/plans.constants';

/**
 * Editor de un plan (patrón 1F «ficha con edición»): `DetailHeader` con retorno al listado, formulario y confirmación
 * con motivo obligatorio. El servidor decide el acceso: sin `plans:write` el formulario es de solo lectura.
 */
const PlanEditorPage = () => {
  const { planId = '' } = useParams<{ planId: string }>();
  const navigate = useNavigate();
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('plans:read');
  const canEdit = can('plans:write');
  const { data, error, isLoading, isRefreshing, refresh, setData } = usePlans(canRead);
  const [notice, setNotice] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [review, setReview] = useState<{ diff: PlanDiffLine[]; pricing: PricingResult | null }>({ diff: [], pricing: null });
  const headingRef = useRef<HTMLHeadingElement>(null);

  const validId = isPlanId(planId);
  const plan = data && validId ? data.items.find((item) => item.id === planId) : undefined;

  const onSaved = useCallback(
    (catalog: PlanCatalog): void => {
      setData(catalog);
      setFormKey((key) => key + 1);
      setNotice(t('plans.editor.success'));
      headingRef.current?.focus({ preventScroll: true });
    },
    [setData],
  );
  const save = usePlanSave(validId ? planId : 'plan_free', onSaved);
  const { clearConflict, close } = save;

  // Tras un conflicto se carga la versión vigente y el formulario parte de ella (lo editado se descarta tras revisarla).
  const reload = useCallback((): void => {
    clearConflict();
    void fetchPlans(new AbortController().signal)
      .then((fresh) => {
        setData(fresh);
        setFormKey((key) => key + 1);
        close();
      })
      .catch(() => refresh());
  }, [clearConflict, close, setData, refresh]);

  useDynamicPageTitle(plan ? `${plan.name} · ${t('routeTitles.plans')}` : t('routeTitles.plans'));
  const focusedFor = useRef<string | null>(null);
  useEffect(() => {
    if (plan && focusedFor.current !== plan.id) {
      focusedFor.current = plan.id;
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [plan]);

  const onSubmit = (values: PlanFormValues, initial: PlanFormValues): void => {
    setNotice(null);
    const change = changeFromValues(values);
    setReview({
      diff: diffPlan(initial, values, formatNumber),
      pricing: previewPricing({ costCopMonth: change.costCopMonth, ...change.commercial }),
    });
    save.open(change);
  };

  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';
  const notFound = !forbidden && (!validId || (data !== null && plan === undefined));

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} flex flex-col gap-6`}>
      <DetailHeader backTo={CP_PATHS.plans} headingRef={headingRef} isLoading={isLoading} title={plan?.name ?? t('plans.editor.pageTitle')} />

      <p
        role="status"
        aria-live="polite"
        className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}
      >
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>

      {forbidden ? <EmptyState title={t('plans.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {notFound ? (
        <EmptyState
          title={t('plans.notFoundTitle')}
          description={t('plans.notFoundBody')}
          icon={<Icon name="SlidersHorizontal" size="lg" />}
          actionLabel={t('plans.backToList')}
          actionIcon={<Icon name="ArrowLeft" size="sm" />}
          onAction={() => navigate(CP_PATHS.plans)}
        />
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('plans.loadErrorTitle')} onRetry={refresh} /> : null}
      {isLoading ? <PlanEditorSkeleton /> : null}

      {data && plan ? (
        <div aria-busy={isRefreshing} className={isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <PlanEditorForm key={`${plan.id}-${formKey}`} plan={plan} commercial={data.commercial} canEdit={canEdit} onSubmit={onSubmit} />
          <PlanConfirmDialog planName={plan.name} state={save} diff={review.diff} pricing={review.pricing} version={data.version} onReload={reload} />
        </div>
      ) : null}
    </div>
  );
};

export default PlanEditorPage;
