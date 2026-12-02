import { useCallback, useState } from 'react';
import { Button, EmptyState, FormField, Icon, Input, PageHeader, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError, classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource, type MutationState } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { RESOURCE, VERSION_CONFLICT_CODE } from '@/shared/lib';
import { ErrorState, ListToolbar, LoadingRegion, SELECT_CLASSES, Pill, type PillTone } from '@/shared/ui';
import {
  createSupport,
  fetchSupport,
  SUPPORT_KINDS,
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
  updateSupport,
  type SupportInput,
  type SupportStatus,
  type SupportTicket,
} from '../api/platformApi';
import { FormDialog } from '../components/FormDialog';
import { SuccessNotice, WarningBlock } from '../components/Notice';
import { TenantPicker } from '../components/TenantPicker';

const STATUS_STYLE: Record<SupportStatus, { tone: PillTone; icon: 'CircleAlert' | 'Play' | 'Hourglass' | 'CircleCheck' }> = {
  open: { tone: 'warning', icon: 'CircleAlert' },
  in_progress: { tone: 'info', icon: 'Play' },
  waiting: { tone: 'neutral', icon: 'Hourglass' },
  resolved: { tone: 'success', icon: 'CircleCheck' },
};

const pick = <T extends string>(values: readonly T[], value: string, fallback: T): T => values.find((candidate) => candidate === value) ?? fallback;
const BLANK: SupportInput = { tenantId: null, kind: 'support', subject: '', summary: '', priority: 'normal' };

const TicketCard = ({ ticket, canWrite, onOpen }: { ticket: SupportTicket; canWrite: boolean; onOpen: (ticket: SupportTicket) => void }) => {
  const style = STATUS_STYLE[ticket.status];
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={style.tone} icon={style.icon}>
          {t(`support.status.${ticket.status}`)}
        </Pill>
        <Pill tone={ticket.priority === 'high' ? 'danger' : 'neutral'} icon="Flag">
          {t(`support.priority.${ticket.priority}`)}
        </Pill>
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">{t(`support.kind.${ticket.kind}`)}</span>
      </div>
      <h3 className="min-w-0 break-words text-base font-semibold">{ticket.subject}</h3>
      <p className="min-w-0 break-words text-sm text-[var(--color-text-muted)]">{ticket.summary}</p>
      <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('platform.tenantLabel')}</dt>
          <dd className="break-words font-medium">{ticket.tenantName ?? t('platform.noTenant')}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('support.assignee')}</dt>
          <dd className="break-words font-medium">{ticket.assigneeLabel ?? t('support.unassigned')}</dd>
        </div>
      </dl>
      {ticket.resolution ? <p className="break-words rounded-xl bg-[var(--color-surface-hover)] p-3 text-xs">{ticket.resolution}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[var(--color-text-muted)]">{formatDateTime(ticket.updatedAt)}</span>
        {canWrite ? (
          <Button type="button" variant="outline" aria-label={t('support.openTicket', { subject: ticket.subject })} onClick={() => onOpen(ticket)}>
            <Icon name="Pencil" size="sm" />
            {t('support.saveChanges')}
          </Button>
        ) : null}
      </div>
    </li>
  );
};

const CreateDialog = ({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) => {
  const [form, setForm] = useState<SupportInput>(BLANK);
  const run = useCallback((input: SupportInput, key: string) => createSupport(input, key), []);
  const base = useMutation(run, () => {
    setForm(BLANK);
    onDone();
  });
  const mutation: MutationState<void> = { ...base, submit: () => base.submit({ ...form, subject: form.subject.trim(), summary: form.summary.trim() }) };
  const subjectOk = form.subject.trim().length >= 3 && form.subject.trim().length <= 120;
  const summaryOk = form.summary.trim().length >= 10 && form.summary.trim().length <= 1000;
  return (
    <FormDialog open={open} onClose={onClose} title={t('support.createTitle')} description={t('support.createDescription')} submitLabel={t('support.submit')} submitIcon="Save" valid={subjectOk && summaryOk} mutation={mutation}>
      <TenantPicker value={form.tenantId ?? ''} allowNone onChange={(tenantId) => setForm({ ...form, tenantId: tenantId === '' ? null : tenantId })} />
      <FormField label={t('support.kindLabel')}>
        <select className={SELECT_CLASSES} value={form.kind} onChange={(event) => setForm({ ...form, kind: pick(SUPPORT_KINDS, event.target.value, 'support') })}>
          {SUPPORT_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t(`support.kind.${kind}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('support.priorityLabel')}>
        <select className={SELECT_CLASSES} value={form.priority} onChange={(event) => setForm({ ...form, priority: pick(SUPPORT_PRIORITIES, event.target.value, 'normal') })}>
          {SUPPORT_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {t(`support.priority.${priority}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('support.subjectLabel')} error={form.subject !== '' && !subjectOk ? t('support.errors.subject') : undefined}>
        <Input value={form.subject} maxLength={120} onChange={(event) => setForm({ ...form, subject: event.target.value })} />
      </FormField>
      <FormField label={t('support.summaryLabel')} hint={t('support.summaryHint')} error={form.summary !== '' && !summaryOk ? t('support.errors.summary') : undefined}>
        <textarea
          value={form.summary}
          rows={4}
          maxLength={1000}
          onChange={(event) => setForm({ ...form, summary: event.target.value })}
          className="min-h-[7rem] w-full resize-y rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-base text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        />
      </FormField>
    </FormDialog>
  );
};

const EditDialog = ({ ticket, onClose, onDone, onReload }: { ticket: SupportTicket | null; onClose: () => void; onDone: () => void; onReload: () => void }) => {
  const [status, setStatus] = useState<SupportStatus>('open');
  const [assign, setAssign] = useState<'keep' | 'me' | 'none'>('keep');
  const [resolution, setResolution] = useState('');
  const run = useCallback(
    (input: { id: string; version: number; status: SupportStatus; assignToMe?: boolean; resolution?: string }, key: string) =>
      updateSupport(input.id, input.version, { status: input.status, ...(input.assignToMe === undefined ? {} : { assignToMe: input.assignToMe }), ...(input.resolution === undefined ? {} : { resolution: input.resolution }) }, key),
    [],
  );
  const base = useMutation(run, onDone);
  const mutation: MutationState<void> = {
    ...base,
    submit: () =>
      base.submit({
        id: ticket?.id ?? '',
        version: ticket?.version ?? 1,
        status,
        ...(assign === 'keep' ? {} : { assignToMe: assign === 'me' }),
        ...(status === 'resolved' ? { resolution: resolution.trim() } : {}),
      }),
  };
  const resolutionOk = resolution.trim().length >= 10 && resolution.trim().length <= 500;
  const conflict = base.error instanceof ApiError && base.error.status === 409 && base.error.code === VERSION_CONFLICT_CODE;
  return (
    <FormDialog
      key={ticket?.id ?? 'none'}
      open={ticket !== null}
      onClose={onClose}
      title={ticket?.subject ?? t('support.saveChanges')}
      submitLabel={t('support.saveChanges')}
      submitIcon="Save"
      valid={status !== 'resolved' || resolutionOk}
      mutation={mutation}
      conflict={
        conflict ? (
          <WarningBlock title={t('support.conflict.title')} body={t('support.conflict.body')}>
            <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => { onClose(); onReload(); }}>
              <Icon name="RefreshCw" size="sm" />
              {t('support.conflict.reload')}
            </Button>
          </WarningBlock>
        ) : undefined
      }
    >
      <FormField label={t('support.statusLabel')}>
        <select className={SELECT_CLASSES} value={status} onChange={(event) => setStatus(pick(SUPPORT_STATUSES, event.target.value, 'open'))}>
          {SUPPORT_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(`support.status.${value}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('support.assignee')}>
        <select className={SELECT_CLASSES} value={assign} onChange={(event) => setAssign(event.target.value === 'me' ? 'me' : event.target.value === 'none' ? 'none' : 'keep')}>
          <option value="keep">{ticket?.assigneeLabel ?? t('support.unassigned')}</option>
          <option value="me">{t('support.takeIt')}</option>
          <option value="none">{t('support.release')}</option>
        </select>
      </FormField>
      {status === 'resolved' ? (
        <FormField label={t('support.resolutionLabel')} hint={t('support.resolutionHint')} error={resolution !== '' && !resolutionOk ? t('support.errors.resolution') : undefined}>
          <textarea
            value={resolution}
            rows={3}
            maxLength={500}
            onChange={(event) => setResolution(event.target.value)}
            className="min-h-[5rem] w-full resize-y rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-base text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          />
        </FormField>
      ) : null}
    </FormDialog>
  );
};

/**
 * Soporte (patrón 1F «cola de trabajo»): PQR y solicitudes con estado, prioridad y responsable. Leer exige `support:read`;
 * registrar y cambiar, `support:write`. El resumen no admite datos de contacto: el servidor lo rechaza.
 */
const SupportPage = () => {
  usePageTitle('routeTitles.support');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('support:read');
  const canWrite = can('support:write');
  const [status, setStatus] = useState<SupportStatus | null>(null);
  const { data, error, isLoading, isRefreshing, refresh } = useResource(`${RESOURCE.support}:${status ?? RESOURCE.all}`, (signal) => fetchSupport(status, signal), canRead);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<SupportTicket | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('routeTitles.support')}
        description={t('support.subtitle')}
        actions={
          canWrite ? (
            <Button type="button" onClick={() => setCreating(true)}>
              <Icon name="Plus" size="sm" />
              {t('support.create')}
            </Button>
          ) : undefined
        }
      />
      <SuccessNotice message={notice} />
      {forbidden ? <EmptyState title={t('support.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden ? (
        <div className="max-w-xs">
          <FormField label={t('platform.filterStatus')}>
            <select className={SELECT_CLASSES} value={status ?? ''} onChange={(event) => setStatus(event.target.value === '' ? null : pick(SUPPORT_STATUSES, event.target.value, 'open'))}>
              <option value="">{t('platform.allStatuses')}</option>
              {SUPPORT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(`support.status.${value}`)}
                </option>
              ))}
            </select>
          </FormField>
        </div>
      ) : null}
      {!forbidden && isLoading ? (
        <LoadingRegion className="flex flex-col gap-3">
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('support.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data ? (
        <>
          <ListToolbar summary={t('platform.count', { count: data.length })} />
          {data.length === 0 ? (
            <EmptyState
              title={t('support.empty')}
              icon={<Icon name="LifeBuoy" size="lg" />}
              {...(canWrite ? { actionLabel: t('support.emptyAction'), actionIcon: <Icon name="Plus" size="sm" />, onAction: () => setCreating(true) } : {})}
            />
          ) : (
            <ul className={`grid grid-cols-1 gap-4 lg:grid-cols-2 ${isRefreshing ? 'opacity-70' : ''}`}>
              {data.map((ticket) => (
                <TicketCard key={ticket.id} ticket={ticket} canWrite={canWrite} onOpen={setEditing} />
              ))}
            </ul>
          )}
        </>
      ) : null}
      <CreateDialog
        open={creating}
        onClose={() => setCreating(false)}
        onDone={() => {
          setCreating(false);
          setNotice(t('support.created'));
          refresh();
        }}
      />
      <EditDialog
        ticket={editing}
        onClose={() => setEditing(null)}
        onReload={refresh}
        onDone={() => {
          setEditing(null);
          setNotice(t('support.updated'));
          refresh();
        }}
      />
    </div>
  );
};

export default SupportPage;
