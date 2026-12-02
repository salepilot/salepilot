import { useCallback, useState } from 'react';
import { Button, EmptyState, Icon, IconButton, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource } from '@/shared/hooks';
import { formatDateTime, formatNumber, t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { ErrorState, LoadingRegion, ReasonDialog, Pill, type PillTone } from '@/shared/ui';
import { SuccessNotice } from '../components/Notice';
import { fetchHealth, fetchOps, runJob, type Health, type JobResult, type Ops } from '../api/platformApi';

type Job = Ops['jobs'][number];

const JOB_TONE: Record<Job['status'], { tone: PillTone; icon: 'CircleCheck' | 'CircleAlert' | 'Clock' | 'Pause' }> = {
  never: { tone: 'neutral', icon: 'Clock' },
  completed: { tone: 'success', icon: 'CircleCheck' },
  failed: { tone: 'danger', icon: 'CircleAlert' },
  skipped: { tone: 'warning', icon: 'Pause' },
};

const JobCard = ({ job, canRun, onRun }: { job: Job; canRun: boolean; onRun: (name: string) => void }) => {
  const style = JOB_TONE[job.status];
  const summary = Object.entries(job.summary);
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 break-all font-mono text-sm font-semibold">{job.name}</h3>
        {canRun ? (
          <IconButton aria-label={t('ops.job.run', { name: job.name })} variant="outline" size="md" onClick={() => onRun(job.name)}>
            <Icon name="Play" size="sm" />
          </IconButton>
        ) : null}
      </div>
      <Pill tone={style.tone} icon={style.icon}>
        {t(`ops.status.${job.status}`)}
      </Pill>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('ops.job.lastRun')}</dt>
          <dd className="break-words font-medium">{job.lastRunAt ? formatDateTime(job.lastRunAt) : t('platform.never')}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('ops.job.duration')}</dt>
          <dd className="font-medium">{job.durationMs === null ? t('platform.none') : t('ops.job.ms', { value: formatNumber(job.durationMs) })}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('ops.job.trigger')}</dt>
          <dd className="font-medium">{job.trigger ? t(`ops.trigger.${job.trigger}`) : t('platform.none')}</dd>
        </div>
        {job.error ? (
          <div className="min-w-0">
            <dt className="text-[var(--color-text-muted)]">{t('ops.job.error')}</dt>
            <dd className="break-all font-mono font-medium text-[var(--color-danger-text)]">{job.error}</dd>
          </div>
        ) : null}
      </dl>
      {summary.length > 0 ? (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--color-text-muted)]">
          {summary.map(([key, value]) => (
            <li key={key} className="break-all">
              {t('ops.job.summaryEntry', { key, value: String(value) })}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
};

/** Color de la barra según lo gastado: normal, atención (70 %) y crítico (90 %). */
const METER_CLASSES = ['bg-[var(--color-primary)]', 'bg-[var(--color-warning-text)]', 'bg-[var(--color-danger)]'];

const HEALTH_TONE: Record<Health['status'], { tone: PillTone; icon: 'CircleCheck' | 'TriangleAlert' | 'CircleAlert' }> = {
  ok: { tone: 'success', icon: 'CircleCheck' },
  degraded: { tone: 'warning', icon: 'TriangleAlert' },
  down: { tone: 'danger', icon: 'CircleAlert' },
};

/** Estado de las dependencias del servicio con su latencia (lo que antes mostraba el panel del negocio en «Estado del sistema»). */
const ServicesHealth = () => {
  const { data, error, isLoading, refresh } = useResource(RESOURCE.health, (signal) => fetchHealth(signal));
  return (
    <section aria-labelledby="ops-health" className="flex flex-col gap-3">
      <h2 id="ops-health" className="text-base font-semibold">
        {t('ops.healthTitle')}
      </h2>
      {isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-16 rounded-xl" />
        </LoadingRegion>
      ) : null}
      {error !== null && !isLoading ? <ErrorState error={error} title={t('ops.healthError')} onRetry={refresh} /> : null}
      {data ? (
        <>
          <p className="text-xs text-[var(--color-text-muted)]">{t('ops.healthEnvironment', { environment: data.environment })}</p>
          <ul className="flex flex-wrap gap-2">
            {data.checks.map((check) => (
              <li key={check.name}>
                <Pill tone={HEALTH_TONE[check.status].tone} icon={HEALTH_TONE[check.status].icon}>
                  {t('ops.healthEntry', { name: check.name, status: t(`ops.healthStatus.${check.status}`), ms: formatNumber(Math.round(check.latencyMs)) })}
                </Pill>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
};

const MailMeter = ({ mail }: { mail: Ops['mail'] }) => {
  const percent = mail.limit === 0 ? 0 : Math.min(100, Math.round((mail.used / mail.limit) * 100));
  const tone = METER_CLASSES[percent >= 90 ? 2 : percent >= 70 ? 1 : 0];
  return (
    <section aria-labelledby="ops-mail" className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
      <h2 id="ops-mail" className="text-base font-semibold">
        {t('ops.mailTitle')}
      </h2>
      <p className="text-sm">{t('ops.mailUsed', { used: formatNumber(mail.used), limit: formatNumber(mail.limit) })}</p>
      <div role="meter" aria-valuemin={0} aria-valuemax={mail.limit} aria-valuenow={mail.used} aria-label={t('ops.mailTitle')} className="h-3 w-full overflow-hidden rounded-full bg-[var(--color-surface-hover)]">
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">{t('ops.mailRemaining', { count: formatNumber(mail.remaining) })}</p>
      <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-[var(--color-text-muted)]">{t('ops.mailCodes')}</dt>
          <dd className="font-medium">{formatNumber(mail.codes)}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-text-muted)]">{t('ops.mailInvitations')}</dt>
          <dd className="font-medium">{formatNumber(mail.invitations)}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-text-muted)]">{t('ops.mailBookings')}</dt>
          <dd className="font-medium">{mail.bookings === null ? t('ops.mailNotMeasured') : formatNumber(mail.bookings)}</dd>
        </div>
      </dl>
    </section>
  );
};

const WebhookList = ({ webhooks }: { webhooks: Ops['webhooks'] }) => (
  <section aria-labelledby="ops-webhooks" className="flex flex-col gap-3">
    <div className="flex flex-col gap-1">
      <h2 id="ops-webhooks" className="text-base font-semibold">
        {t('ops.webhooksTitle')}
      </h2>
      <p className="text-xs text-[var(--color-text-muted)]">{t('ops.webhooksSummary', { count: formatNumber(webhooks.failures24h) })}</p>
    </div>
    {webhooks.items.length === 0 ? (
      <p className="rounded-xl border border-dashed border-[var(--color-border)] p-4 text-sm text-[var(--color-text-muted)]">{t('ops.webhooksEmpty')}</p>
    ) : (
      <ul className="flex flex-col gap-2">
        {webhooks.items.map((item) => (
          <li key={item.id} className="flex min-w-0 flex-col gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Pill tone="danger" icon="CircleAlert">
                {t(`ops.webhook.reasons.${item.reason}`)}
              </Pill>
              <span className="font-medium">{t(`ops.webhook.${item.provider}`)}</span>
              <span className="text-xs text-[var(--color-text-muted)]">{t('ops.webhook.status', { status: item.status })}</span>
              {item.tenantId ? <span className="break-all font-mono text-xs text-[var(--color-text-muted)]">{item.tenantId}</span> : null}
            </div>
            <div className="flex min-w-0 flex-col text-xs text-[var(--color-text-muted)] sm:items-end">
              <span>{formatDateTime(item.at)}</span>
              <span>{item.retryable ? t('ops.webhook.retryYes') : t('ops.webhook.retryNo')}</span>
            </div>
          </li>
        ))}
      </ul>
    )}
  </section>
);

/**
 * Operación (patrón 1F «tablero de estado»): trabajos programados, cola, presupuesto de correos y fallos de webhooks.
 * Todo es lectura con `ops:read`; ejecutar un trabajo exige `ops:run` (solo SUPER_ADMIN), con motivo.
 */
const OperationsPage = () => {
  usePageTitle('routeTitles.operations');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('ops:read');
  const { data, error, isLoading, isRefreshing, refresh } = useResource(RESOURCE.ops, (signal) => fetchOps(signal), canRead);
  const [target, setTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  const run = useCallback((input: { name: string; reason: string }, key: string) => runJob(input.name, input.reason, key), []);
  const mutation = useMutation(run, (result: JobResult) => {
    setTarget(null);
    setNotice(t('ops.runDone', { name: result.name, status: t(`ops.status.${result.status}`) }));
    refresh();
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('routeTitles.operations')}
        description={data ? `${t('ops.subtitle')} ${formatDateTime(data.generatedAt)}` : t('ops.subtitle')}
        actions={
          canRead ? (
            <Button type="button" variant="outline" onClick={refresh} disabled={isLoading || isRefreshing}>
              <Icon name="RefreshCw" size="sm" />
              {t('platform.refresh')}
            </Button>
          ) : undefined
        }
      />
      <SuccessNotice message={notice} />
      {forbidden ? <EmptyState title={t('ops.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && isLoading ? (
        <LoadingRegion className="flex flex-col gap-4">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('ops.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data ? (
        <div className={`flex flex-col gap-6 ${isRefreshing ? 'opacity-70' : ''}`}>
          {can('sandbox:use') ? <ServicesHealth /> : null}
          <MailMeter mail={data.mail} />
          <section aria-labelledby="ops-queue" className="flex flex-col gap-3">
            <h2 id="ops-queue" className="text-base font-semibold">
              {t('ops.queueTitle')}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Pill tone="info" icon="Clock">
                {t('ops.queue.queued')}: {formatNumber(data.queue.queued)}
              </Pill>
              <Pill tone="info" icon="Play">
                {t('ops.queue.running')}: {formatNumber(data.queue.running)}
              </Pill>
              <Pill tone={data.queue.failed > 0 ? 'danger' : 'neutral'} icon="CircleAlert">
                {t('ops.queue.failed')}: {formatNumber(data.queue.failed)}
              </Pill>
            </div>
          </section>
          <section aria-labelledby="ops-jobs" className="flex flex-col gap-3">
            <h2 id="ops-jobs" className="text-base font-semibold">
              {t('ops.jobsTitle')}
            </h2>
            {data.jobs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--color-border)] p-4 text-sm text-[var(--color-text-muted)]">{t('ops.jobsEmpty')}</p>
            ) : (
              <ul className={RESPONSIVE_GRID.entity}>
                {data.jobs.map((job) => (
                  <JobCard key={job.name} job={job} canRun={can('ops:run')} onRun={setTarget} />
                ))}
              </ul>
            )}
          </section>
          <WebhookList webhooks={data.webhooks} />
        </div>
      ) : null}
      <ReasonDialog
        open={target !== null}
        onClose={() => { setTarget(null); mutation.reset(); }}
        critical
        title={t('ops.runTitle')}
        description={`${target ?? ''} — ${t('ops.runDescription')}`}
        confirmLabel={t('ops.runConfirm')}
        confirmIcon="Play"
        mutation={{ ...mutation, submit: (reason) => mutation.submit({ name: target ?? '', reason }) }}
      />
    </div>
  );
};

export default OperationsPage;
