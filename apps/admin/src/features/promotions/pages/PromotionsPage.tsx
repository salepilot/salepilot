import { useCallback, useState } from 'react';
import { Button, EmptyState, FormField, Icon, Input, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError, classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource, type MutationState } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { RESOURCE, VERSION_CONFLICT_CODE } from '@/shared/lib';
import { fromBogotaInput, toBogotaInput } from '@/shared/lib/bogotaDate';
import { ErrorState, LoadingRegion, ReasonDialog, Switch } from '@/shared/ui';
import {
  createPromotion,
  fetchPromotions,
  PROMO_PLAN_IDS,
  updatePromotion,
  type Lifecycle,
  type Promotion,
  type PromoPlanId,
  type PromotionInput,
} from '../api/promotionsApi';

const DAY_MS = 86_400_000;

interface Form {
  name: string;
  percent: string;
  planIds: PromoPlanId[];
  startsAt: string;
  endsAt: string;
  active: boolean;
}

const blank = (): Form => ({
  name: '',
  percent: '10',
  planIds: ['plan_pro'],
  startsAt: toBogotaInput(new Date().toISOString()),
  endsAt: toBogotaInput(new Date(Date.now() + 30 * DAY_MS).toISOString()),
  active: true,
});
const formOf = (promotion: Promotion): Form => ({
  name: promotion.name,
  percent: String(promotion.percentOff),
  planIds: promotion.planIds,
  startsAt: toBogotaInput(promotion.startsAt),
  endsAt: toBogotaInput(promotion.endsAt),
  active: promotion.active,
});

const STATUS_STYLE: Record<Lifecycle, string> = {
  running: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]',
  scheduled: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
  ended: 'bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]',
  inactive: 'bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]',
};

const PromotionDialog = ({ editing, open, onClose, onSaved, onConflict }: { editing: Promotion | null; open: boolean; onClose: () => void; onSaved: (promotion: Promotion) => void; onConflict: () => void }) => {
  const [form, setForm] = useState<Form>(() => (editing ? formOf(editing) : blank()));
  const startsIso = fromBogotaInput(form.startsAt);
  const endsIso = fromBogotaInput(form.endsAt);
  const percent = Number(form.percent);
  const problems = {
    name: form.name.trim().length < 3 || form.name.trim().length > 80 ? t('promotions.errors.name') : undefined,
    percent: !Number.isInteger(percent) || percent < 1 || percent > 90 ? t('promotions.errors.percent') : undefined,
    planIds: form.planIds.length === 0 ? t('promotions.errors.plans') : undefined,
    endsAt: startsIso === null || endsIso === null ? t('promotions.errors.dates') : Date.parse(endsIso) <= Date.parse(startsIso) ? t('promotions.errors.order') : undefined,
  };
  const valid = Object.values(problems).every((problem) => problem === undefined);
  const run = useCallback(
    (input: PromotionInput, key: string) => (editing ? updatePromotion(editing.id, editing.version, input, key) : createPromotion(input, key)),
    [editing],
  );
  const base = useMutation(run, onSaved);
  const conflict = base.error instanceof ApiError && base.error.status === 409 && base.error.code === VERSION_CONFLICT_CODE;
  const mutation: MutationState<string> = {
    ...base,
    submit: (reason) => base.submit({ name: form.name.trim(), percentOff: percent, planIds: form.planIds, startsAt: startsIso ?? '', endsAt: endsIso ?? '', active: form.active, reason }),
  };

  return (
    <ReasonDialog
      open={open}
      onClose={onClose}
      critical
      title={editing ? t('promotions.dialog.editTitle') : t('promotions.dialog.createTitle')}
      description={t('promotions.dialog.description')}
      confirmLabel={editing ? t('promotions.dialog.saveConfirm') : t('promotions.dialog.createConfirm')}
      confirmIcon="Save"
      extraValid={valid}
      mutation={mutation}
      conflict={
        conflict ? (
          <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
            <p className="font-semibold">{t('promotions.conflict.title')}</p>
            <p>{t('promotions.conflict.body')}</p>
            <Button type="button" variant="outline" size="sm" className="self-start" onClick={onConflict}>
              <Icon name="RefreshCw" size="sm" />
              {t('promotions.conflict.reload')}
            </Button>
          </div>
        ) : undefined
      }
    >
      <FormField label={t('promotions.name')} error={problems.name} required>
        <Input value={form.name} maxLength={80} autoComplete="off" onChange={(event) => setForm({ ...form, name: event.target.value })} />
      </FormField>
      <FormField label={t('promotions.percent')} error={problems.percent} hint={t('promotions.percentHint')} required>
        <Input type="number" inputMode="numeric" min={1} max={90} value={form.percent} onChange={(event) => setForm({ ...form, percent: event.target.value })} />
      </FormField>
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">{t('promotions.plans')}</legend>
        {PROMO_PLAN_IDS.map((planId) => (
          <label key={planId} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 text-sm">
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
              checked={form.planIds.includes(planId)}
              onChange={(event) => setForm({ ...form, planIds: event.target.checked ? [...form.planIds, planId] : form.planIds.filter((id) => id !== planId) })}
            />
            {t(`promotions.planNames.${planId}`)}
          </label>
        ))}
        {problems.planIds ? <p className="text-xs text-[var(--color-danger-text)]">{problems.planIds}</p> : null}
      </fieldset>
      <div className={RESPONSIVE_GRID.form}>
        <FormField label={t('promotions.startsAt')} hint={t('promotions.bogota')} required>
          <Input type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} />
        </FormField>
        <FormField label={t('promotions.endsAt')} error={problems.endsAt} required>
          <Input type="datetime-local" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} />
        </FormField>
      </div>
      <Switch label={t('promotions.active')} description={t('promotions.activeHint')} checked={form.active} onChange={(next) => setForm({ ...form, active: next })} />
    </ReasonDialog>
  );
};

/**
 * Promociones (patrón 1F «lista de tarjetas con diálogo»): descuento porcentual sobre el precio mensual de lanzamiento de
 * Pro y Business, con fechas y estado calculado por el servidor. No se borra nada: se desactiva. Leer exige `billing:read`;
 * crear y cambiar, `billing:write` (solo SUPER_ADMIN), con motivo.
 */
const PromotionsPage = () => {
  usePageTitle('routeTitles.promotions');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('billing:read');
  const canWrite = can('billing:write');
  const { data, error, isLoading, isRefreshing, refresh } = useResource(RESOURCE.promotions, (signal) => fetchPromotions(signal), canRead);
  const [dialog, setDialog] = useState<{ editing: Promotion | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('routeTitles.promotions')}
        description={t('promotions.subtitle')}
        actions={
          canWrite ? (
            <Button onClick={() => setDialog({ editing: null })}>
              <Icon name="Plus" size="sm" />
              {t('promotions.new')}
            </Button>
          ) : undefined
        }
      />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      <p className="rounded-xl bg-[var(--color-surface-subtle)] p-3 text-sm text-[var(--color-text-muted)]">{t('promotions.note')}</p>
      {forbidden ? <EmptyState title={t('promotions.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && isLoading ? (
        <LoadingRegion className={RESPONSIVE_GRID.entity}>
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-[11rem] rounded-2xl" />
          ))}
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('promotions.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data && data.length === 0 ? (
        <EmptyState
          title={t('promotions.emptyTitle')}
          description={t('promotions.emptyBody')}
          icon={<Icon name="Percent" size="lg" />}
          {...(canWrite ? { actionLabel: t('promotions.new'), actionIcon: <Icon name="Plus" size="sm" />, onAction: () => setDialog({ editing: null }) } : {})}
        />
      ) : null}
      {!forbidden && data && data.length > 0 ? (
        <ul aria-busy={isRefreshing} className={`${RESPONSIVE_GRID.entity} ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          {data.map((promotion) => (
            <li key={promotion.id} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="min-w-0 break-words text-base font-semibold">{promotion.name}</h2>
                <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[promotion.status]}`}>{t(`promotions.status.${promotion.status}`)}</span>
              </div>
              <p className="text-2xl font-bold text-[var(--color-primary)]">{t('promotions.percentValue', { percent: promotion.percentOff })}</p>
              <p className="text-sm text-[var(--color-text-muted)]">{promotion.planIds.map((planId) => t(`promotions.planNames.${planId}`)).join(', ')}</p>
              <p className="text-xs text-[var(--color-text-muted)]">{t('promotions.range', { from: formatDateTime(promotion.startsAt), to: formatDateTime(promotion.endsAt) })}</p>
              {canWrite ? (
                <Button type="button" variant="outline" size="sm" className="mt-1 self-start" onClick={() => setDialog({ editing: promotion })}>
                  <Icon name="Pencil" size="sm" />
                  {t('promotions.edit')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {dialog ? (
        <PromotionDialog
          key={dialog.editing ? `${dialog.editing.id}:${dialog.editing.version}` : 'new'}
          editing={dialog.editing}
          open
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setNotice(t('promotions.saved'));
            refresh();
          }}
          onConflict={() => {
            setDialog(null);
            refresh();
          }}
        />
      ) : null}
    </div>
  );
};

export default PromotionsPage;
