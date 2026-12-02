import { useCallback, useState } from 'react';
import { Button, EmptyState, FormField, Icon, IconButton, PageHeader, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError, classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource, type MutationState } from '@/shared/hooks';
import { formatDateTime, formatNumber, t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { ErrorState, LoadingRegion, ReasonDialog, SELECT_CLASSES, Pill } from '@/shared/ui';
import { createBlock, fetchAbuse, releaseBlock, type Abuse, type AbuseBlock } from '../api/platformApi';
import { SuccessNotice } from '../components/Notice';

type Subject = Abuse['subjects'][number];

/** Duraciones ofrecidas (minutos). PROPUESTA (ajustable): el servidor acepta de 5 minutos a 7 días. */
const DURATIONS = [
  { minutes: 15, key: 'm15' },
  { minutes: 60, key: 'h1' },
  { minutes: 360, key: 'h6' },
  { minutes: 1440, key: 'h24' },
  { minutes: 10080, key: 'd7' },
] as const;

const shortId = (id: string): string => `${id.slice(0, 8)}…`;

const SubjectCard = ({ subject, canBlock, onBlock, onRelease }: { subject: Subject; canBlock: boolean; onBlock: (subject: Subject) => void; onRelease: (block: AbuseBlock) => void }) => (
  <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 flex-col gap-1">
        <Pill tone="neutral" icon={subject.kind === 'ip' ? 'ShieldAlert' : 'Store'}>
          {t(`abuse.kind.${subject.kind}`)}
        </Pill>
        <p className="break-all font-mono text-sm font-semibold">{subject.kind === 'tenant' ? (subject.tenantName ?? subject.id) : shortId(subject.id)}</p>
      </div>
      {canBlock && subject.kind === 'ip' ? (
        subject.block ? (
          <IconButton aria-label={t('abuse.release', { id: shortId(subject.id) })} variant="outline" onClick={() => subject.block && onRelease(subject.block)}>
            <Icon name="LockOpen" size="sm" />
          </IconButton>
        ) : (
          <IconButton aria-label={t('abuse.block', { id: shortId(subject.id) })} variant="danger" onClick={() => onBlock(subject)}>
            <Icon name="Ban" size="sm" />
          </IconButton>
        )
      ) : null}
    </div>
    <ul className="flex flex-wrap gap-2 text-xs">
      <li>
        <Pill tone="warning" icon="Gauge">
          {t('abuse.rateLimited', { count: formatNumber(subject.rateLimited) })}
        </Pill>
      </li>
      <li>
        <Pill tone="danger" icon="Lock">
          {t('abuse.authFailures', { count: formatNumber(subject.authFailures) })}
        </Pill>
      </li>
    </ul>
    <p className="text-xs text-[var(--color-text-muted)]">{t('abuse.lastAt', { at: formatDateTime(subject.lastAt) })}</p>
    {subject.block ? (
      <Pill tone="danger" icon="Ban">
        {t('abuse.blocked', { at: formatDateTime(subject.block.expiresAt) })}
      </Pill>
    ) : null}
  </li>
);

const BlockRow = ({ block }: { block: AbuseBlock }) => (
  <li className="flex min-w-0 flex-col gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Pill tone={block.active ? 'danger' : 'neutral'} icon={block.active ? 'Ban' : 'LockOpen'}>
        {block.active ? t('abuse.blockActive') : block.releasedAt ? t('abuse.blockReleased') : t('abuse.blockEnded')}
      </Pill>
      <span className="break-all font-mono text-xs">{shortId(block.subjectId)}</span>
    </div>
    <p className="min-w-0 break-words text-xs text-[var(--color-text-muted)]">{block.reason}</p>
    <p className="shrink-0 text-xs text-[var(--color-text-muted)]">{formatDateTime(block.expiresAt)}</p>
  </li>
);

/**
 * Abuso (patrón 1F «tablero de estado»): orígenes y negocios que toparon límites de frecuencia o fallaron accesos, con
 * bloqueo temporal justificado y reversible. Leer exige `abuse:read`; bloquear y liberar, `abuse:block` (solo SUPER_ADMIN).
 * El origen se muestra con un resumen irreversible: la IP no se guarda ni se muestra.
 */
const AbusePage = () => {
  usePageTitle('routeTitles.abuse');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('abuse:read');
  const canBlock = can('abuse:block');
  const { data, error, isLoading, isRefreshing, refresh } = useResource(RESOURCE.abuse, (signal) => fetchAbuse(signal), canRead);
  const [blocking, setBlocking] = useState<Subject | null>(null);
  const [releasing, setReleasing] = useState<AbuseBlock | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  const runBlock = useCallback((input: { subjectId: string; minutes: number; reason: string }, key: string) => createBlock(input, key), []);
  const block = useMutation(runBlock, () => {
    setBlocking(null);
    setNotice(t('abuse.blocked_ok'));
    refresh();
  });
  const runRelease = useCallback((input: { id: string; reason: string }, key: string) => releaseBlock(input.id, input.reason, key), []);
  const release = useMutation(runRelease, () => {
    setReleasing(null);
    setNotice(t('abuse.released_ok'));
    refresh();
  });
  const blockMutation: MutationState<string> = { ...block, submit: (reason) => block.submit({ subjectId: blocking?.id ?? '', minutes, reason }) };
  const releaseMutation: MutationState<string> = { ...release, submit: (reason) => release.submit({ id: releasing?.id ?? '', reason }) };
  const failure = block.error instanceof ApiError ? block.error : release.error instanceof ApiError ? release.error : null;
  const stateMessage = failure?.code === 'abuse_block_exists' ? t('abuse.errors.exists') : failure?.code === 'abuse_block_not_active' ? t('abuse.errors.notActive') : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('routeTitles.abuse')}
        description={t('abuse.subtitle', { hours: data?.windowHours ?? 24 })}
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
      {forbidden ? <EmptyState title={t('abuse.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && isLoading ? (
        <LoadingRegion className="flex flex-col gap-3">
          <Skeleton className="h-32 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('abuse.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data ? (
        <div className={`flex flex-col gap-6 ${isRefreshing ? 'opacity-70' : ''}`}>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('abuse.thresholds', { rate: data.thresholds.rateLimited, auth: data.thresholds.authFailures })} {t('abuse.idNote')}
          </p>
          <section aria-labelledby="abuse-subjects" className="flex flex-col gap-3">
            <h2 id="abuse-subjects" className="text-base font-semibold">
              {t('abuse.subjectsTitle')}
            </h2>
            {data.subjects.length === 0 ? (
              <EmptyState title={t('abuse.subjectsEmpty')} icon={<Icon name="ShieldCheck" size="lg" />} />
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {data.subjects.map((subject) => (
                  <SubjectCard
                    key={`${subject.kind}:${subject.id}`}
                    subject={subject}
                    canBlock={canBlock}
                    onBlock={(item) => { block.reset(); setMinutes(60); setBlocking(item); }}
                    onRelease={(item) => { release.reset(); setReleasing(item); }}
                  />
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="abuse-blocks" className="flex flex-col gap-3">
            <h2 id="abuse-blocks" className="text-base font-semibold">
              {t('abuse.blocksTitle')}
            </h2>
            {data.blocks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--color-border)] p-4 text-sm text-[var(--color-text-muted)]">{t('abuse.blocksEmpty')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.blocks.map((item) => (
                  <BlockRow key={item.id} block={item} />
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
      <ReasonDialog
        open={blocking !== null}
        onClose={() => setBlocking(null)}
        critical
        title={t('abuse.blockTitle')}
        description={t('abuse.blockDescription')}
        confirmLabel={t('abuse.blockConfirm')}
        confirmIcon="Ban"
        mutation={blockMutation}
        conflict={stateMessage ? <p role="alert" className="text-sm text-[var(--color-warning-text)]">{stateMessage}</p> : undefined}
      >
        <FormField label={t('abuse.minutesLabel')}>
          <select className={SELECT_CLASSES} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
            {DURATIONS.map((option) => (
              <option key={option.minutes} value={option.minutes}>
                {t(`abuse.minutes.${option.key}`)}
              </option>
            ))}
          </select>
        </FormField>
      </ReasonDialog>
      <ReasonDialog
        open={releasing !== null}
        onClose={() => setReleasing(null)}
        title={t('abuse.releaseTitle')}
        description={t('abuse.releaseDescription')}
        confirmLabel={t('abuse.releaseConfirm')}
        confirmIcon="LockOpen"
        mutation={releaseMutation}
        conflict={stateMessage ? <p role="alert" className="text-sm text-[var(--color-warning-text)]">{stateMessage}</p> : undefined}
      />
    </div>
  );
};

export default AbusePage;
