import { useCallback, useState } from 'react';
import { Button, EmptyState, FormField, Icon, Input, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError, classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { RESOURCE, VERSION_CONFLICT_CODE } from '@/shared/lib';
import { fromBogotaInput, toBogotaInput } from '@/shared/lib/bogotaDate';
import { Dialog, ErrorState, LoadingRegion, SELECT_CLASSES, Switch } from '@/shared/ui';
import { createBanner, fetchBanners, PLACEMENTS, TONES, updateBanner, type Banner, type BannerInput, type Lifecycle, type Placement, type Tone } from '../api/bannersApi';

const MESSAGE_MIN = 3;
const MESSAGE_MAX = 160;
const LABEL_MAX = 40;
const TONE_PREVIEW: Record<Tone, string> = {
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
  promo: 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]',
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
};
const STATUS_STYLE: Record<Lifecycle, string> = {
  running: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]',
  scheduled: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
  ended: 'bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]',
  inactive: 'bg-[var(--color-surface-hover)] text-[var(--color-text-muted)]',
};

/** Espejo de la regla del servidor: `https://…` o una ruta interna con una sola `/` inicial. */
const isSafeLink = (value: string): boolean => {
  if (value.startsWith('/')) return !value.startsWith('//') && !value.includes('\\');
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.username === '' && url.password === '';
  } catch {
    return false;
  }
};
const hasMarkup = (value: string): boolean => value.includes('<') || value.includes('>');

interface Form {
  placement: Placement;
  message: string;
  linkLabel: string;
  linkUrl: string;
  tone: Tone;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

const blank = (): Form => ({ placement: 'top_bar', message: '', linkLabel: '', linkUrl: '', tone: 'promo', startsAt: toBogotaInput(new Date().toISOString()), endsAt: '', active: true });
const formOf = (banner: Banner): Form => ({
  placement: banner.placement,
  message: banner.message,
  linkLabel: banner.linkLabel ?? '',
  linkUrl: banner.linkUrl ?? '',
  tone: banner.tone,
  startsAt: toBogotaInput(banner.startsAt),
  endsAt: toBogotaInput(banner.endsAt),
  active: banner.active,
});

const pick = <T extends string>(options: readonly T[], value: string, fallback: T): T => options.find((option) => option === value) ?? fallback;

const BannerForm = ({ editing, onClose, onSaved, onConflict }: { editing: Banner | null; onClose: () => void; onSaved: () => void; onConflict: () => void }) => {
  const [form, setForm] = useState<Form>(() => (editing ? formOf(editing) : blank()));
  const message = form.message.trim();
  const startsIso = fromBogotaInput(form.startsAt);
  const endsIso = form.endsAt === '' ? null : fromBogotaInput(form.endsAt);
  const hasLink = form.linkUrl.trim() !== '';
  const problems = {
    message: message.length < MESSAGE_MIN || message.length > MESSAGE_MAX ? t('banners.errors.message', { min: MESSAGE_MIN, max: MESSAGE_MAX }) : hasMarkup(message) ? t('banners.errors.markup') : undefined,
    linkUrl: hasLink && !isSafeLink(form.linkUrl.trim()) ? t('banners.errors.link') : undefined,
    linkLabel: hasLink && (form.linkLabel.trim() === '' || form.linkLabel.trim().length > LABEL_MAX) ? t('banners.errors.label', { max: LABEL_MAX }) : undefined,
    startsAt: startsIso === null ? t('banners.errors.dates') : undefined,
    endsAt: form.endsAt !== '' && endsIso === null ? t('banners.errors.dates') : startsIso !== null && endsIso !== null && Date.parse(endsIso) <= Date.parse(startsIso) ? t('banners.errors.order') : undefined,
  };
  const valid = Object.values(problems).every((problem) => problem === undefined);

  const run = useCallback((input: BannerInput, key: string) => (editing ? updateBanner(editing.id, editing.version, input, key) : createBanner(input, key)), [editing]);
  const mutation = useMutation(run, onSaved);
  const conflict = mutation.error instanceof ApiError && mutation.error.status === 409 && mutation.error.code === VERSION_CONFLICT_CODE;
  const input = (): BannerInput => ({
    placement: form.placement,
    message,
    linkLabel: hasLink ? form.linkLabel.trim() : null,
    linkUrl: hasLink ? form.linkUrl.trim() : null,
    tone: form.tone,
    startsAt: startsIso ?? '',
    endsAt: endsIso,
    active: form.active,
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) mutation.submit(input());
      }}
    >
      <FormField label={t('banners.placement')}>
        <select className={SELECT_CLASSES} value={form.placement} disabled={mutation.isPending} onChange={(event) => setForm({ ...form, placement: pick(PLACEMENTS, event.target.value, form.placement) })}>
          {PLACEMENTS.map((option) => (
            <option key={option} value={option}>
              {t(`banners.placements.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('banners.message')} hint={t('banners.messageHint', { max: MESSAGE_MAX })} error={problems.message} required>
        <Input value={form.message} maxLength={MESSAGE_MAX} autoComplete="off" disabled={mutation.isPending} onChange={(event) => setForm({ ...form, message: event.target.value })} />
      </FormField>
      <div className={RESPONSIVE_GRID.form}>
        <FormField label={t('banners.linkUrl')} hint={t('banners.linkUrlHint')} error={problems.linkUrl}>
          <Input value={form.linkUrl} maxLength={300} autoComplete="off" disabled={mutation.isPending} onChange={(event) => setForm({ ...form, linkUrl: event.target.value })} />
        </FormField>
        <FormField label={t('banners.linkLabel')} error={problems.linkLabel}>
          <Input value={form.linkLabel} maxLength={LABEL_MAX} autoComplete="off" disabled={mutation.isPending} onChange={(event) => setForm({ ...form, linkLabel: event.target.value })} />
        </FormField>
      </div>
      <FormField label={t('banners.tone')}>
        <select className={SELECT_CLASSES} value={form.tone} disabled={mutation.isPending} onChange={(event) => setForm({ ...form, tone: pick(TONES, event.target.value, form.tone) })}>
          {TONES.map((option) => (
            <option key={option} value={option}>
              {t(`banners.tones.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
      <div className={RESPONSIVE_GRID.form}>
        <FormField label={t('banners.startsAt')} hint={t('banners.bogota')} error={problems.startsAt} required>
          <Input type="datetime-local" value={form.startsAt} disabled={mutation.isPending} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} />
        </FormField>
        <FormField label={t('banners.endsAt')} hint={t('banners.endsAtHint')} error={problems.endsAt}>
          <Input type="datetime-local" value={form.endsAt} disabled={mutation.isPending} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} />
        </FormField>
      </div>
      <Switch label={t('banners.active')} description={t('banners.activeHint')} checked={form.active} onChange={(next) => setForm({ ...form, active: next })} disabled={mutation.isPending} />
      {message !== '' ? (
        <div aria-label={t('banners.preview')} role="group" className="flex flex-col gap-1">
          <p className="text-xs text-[var(--color-text-muted)]">{t('banners.preview')}</p>
          <div className={`rounded-xl px-4 py-2 text-center text-sm font-semibold ${TONE_PREVIEW[form.tone]}`}>
            {message}
            {hasLink && form.linkLabel.trim() !== '' ? <span className="ml-2 underline">{form.linkLabel.trim()}</span> : null}
          </div>
        </div>
      ) : null}
      {conflict ? (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <p className="font-semibold">{t('banners.conflict.title')}</p>
          <p>{t('banners.conflict.body')}</p>
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={onConflict}>
            <Icon name="RefreshCw" size="sm" />
            {t('banners.conflict.reload')}
          </Button>
        </div>
      ) : mutation.error !== null ? (
        <ErrorState error={mutation.error} title={t('banners.errorTitle')} onRetry={() => valid && mutation.submit(input())} />
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={!valid || mutation.isPending || conflict} isLoading={mutation.isPending}>
          <Icon name="Save" size="sm" />
          {mutation.isPending ? t('reason.submitting') : editing ? t('banners.saveConfirm') : t('banners.createConfirm')}
        </Button>
      </div>
    </form>
  );
};

/**
 * Avisos de la página de inicio (patrón 1F «lista de tarjetas con diálogo»): la franja superior de la landing y los avisos
 * de la sección de precios. Texto plano y enlaces https o internos; estado calculado por el servidor; no se borra nada.
 * Leer exige `design:read`; crear y cambiar, `design:publish`.
 */
const BannersPage = () => {
  usePageTitle('routeTitles.banners');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('design:read');
  const canWrite = can('design:publish');
  const { data, error, isLoading, isRefreshing, refresh } = useResource(RESOURCE.banners, (signal) => fetchBanners(signal), canRead);
  const [dialog, setDialog] = useState<{ editing: Banner | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('routeTitles.banners')}
        description={t('banners.subtitle')}
        actions={
          canWrite ? (
            <Button onClick={() => setDialog({ editing: null })}>
              <Icon name="Plus" size="sm" />
              {t('banners.new')}
            </Button>
          ) : undefined
        }
      />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      {forbidden ? <EmptyState title={t('banners.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && isLoading ? (
        <LoadingRegion className={RESPONSIVE_GRID.entity}>
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-[10rem] rounded-2xl" />
          ))}
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('banners.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data && data.length === 0 ? (
        <EmptyState
          title={t('banners.emptyTitle')}
          description={t('banners.emptyBody')}
          icon={<Icon name="Megaphone" size="lg" />}
          {...(canWrite ? { actionLabel: t('banners.new'), actionIcon: <Icon name="Plus" size="sm" />, onAction: () => setDialog({ editing: null }) } : {})}
        />
      ) : null}
      {!forbidden && data && data.length > 0 ? (
        <ul aria-busy={isRefreshing} className={`${RESPONSIVE_GRID.entity} ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          {data.map((banner) => (
            <li key={banner.id} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-[var(--color-text-muted)]">{t(`banners.placements.${banner.placement}`)}</p>
                <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLE[banner.status]}`}>{t(`banners.status.${banner.status}`)}</span>
              </div>
              <div className={`rounded-xl px-3 py-2 text-center text-sm font-semibold ${TONE_PREVIEW[banner.tone]}`}>
                <span className="break-words">{banner.message}</span>
              </div>
              {banner.linkUrl ? <p className="break-all text-xs text-[var(--color-text-muted)]">{t('banners.linkSummary', { label: banner.linkLabel ?? '', url: banner.linkUrl })}</p> : null}
              <p className="text-xs text-[var(--color-text-muted)]">
                {banner.endsAt ? t('banners.range', { from: formatDateTime(banner.startsAt), to: formatDateTime(banner.endsAt) }) : t('banners.rangeOpen', { from: formatDateTime(banner.startsAt) })}
              </p>
              {canWrite ? (
                <Button type="button" variant="outline" size="sm" className="mt-1 self-start" onClick={() => setDialog({ editing: banner })}>
                  <Icon name="Pencil" size="sm" />
                  {t('banners.edit')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Dialog open={dialog !== null} onClose={() => setDialog(null)} title={dialog?.editing ? t('banners.editTitle') : t('banners.createTitle')} description={t('banners.dialogDescription')} dismissible={false}>
        {dialog ? (
          <BannerForm
            key={dialog.editing ? `${dialog.editing.id}:${dialog.editing.version}` : 'new'}
            editing={dialog.editing}
            onClose={() => setDialog(null)}
            onSaved={() => {
              setDialog(null);
              setNotice(t('banners.saved'));
              refresh();
            }}
            onConflict={() => {
              setDialog(null);
              refresh();
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
};

export default BannersPage;
