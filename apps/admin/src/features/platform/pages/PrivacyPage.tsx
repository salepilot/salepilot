import { useCallback, useState } from 'react';
import { Button, EmptyState, FormField, Icon, Input, PageHeader, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError, classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource, type MutationState } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { ErrorState, ListToolbar, LoadingRegion, ReasonDialog, SELECT_CLASSES, Pill, type PillTone } from '@/shared/ui';
import {
  attendPrivacy,
  createPrivacy,
  fetchPrivacy,
  PRIVACY_CHANNELS,
  PRIVACY_KINDS,
  PRIVACY_STATUSES,
  type PrivacyInput,
  type PrivacyRequest,
  type PrivacyStatus,
} from '../api/platformApi';
import { FormDialog } from '../components/FormDialog';
import { SuccessNotice } from '../components/Notice';
import { TenantPicker } from '../components/TenantPicker';

const STATUS_STYLE: Record<PrivacyStatus, { tone: PillTone; icon: 'Clock' | 'CircleCheck' | 'Ban' }> = {
  pending: { tone: 'warning', icon: 'Clock' },
  done: { tone: 'success', icon: 'CircleCheck' },
  rejected: { tone: 'neutral', icon: 'Ban' },
};

const pick = <T extends string>(values: readonly T[], value: string, fallback: T): T => values.find((candidate) => candidate === value) ?? fallback;
const BLANK: PrivacyInput = { tenantId: '', kind: 'erasure', channel: 'email', reference: '' };

const RequestCard = ({ item, canWrite, onAttend }: { item: PrivacyRequest; canWrite: boolean; onAttend: (item: PrivacyRequest) => void }) => {
  const style = STATUS_STYLE[item.status];
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={style.tone} icon={style.icon}>
          {t(`privacy.status.${item.status}`)}
        </Pill>
        {item.overdue ? (
          <Pill tone="danger" icon="CircleAlert">
            {t('privacy.overdue')}
          </Pill>
        ) : null}
        <span className="text-sm font-semibold">{t(`privacy.kind.${item.kind}`)}</span>
      </div>
      <p className="min-w-0 break-words text-base font-semibold">{item.tenantName}</p>
      <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('privacy.reference')}</dt>
          <dd className="break-all font-mono font-medium">{item.reference}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('privacy.channelLabel')}</dt>
          <dd className="font-medium">{t(`privacy.channel.${item.channel}`)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('privacy.receivedLabel')}</dt>
          <dd className="font-medium">{formatDateTime(item.receivedAt)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[var(--color-text-muted)]">{t('privacy.dueLabel')}</dt>
          <dd className="font-medium">{formatDateTime(item.dueAt)}</dd>
        </div>
      </dl>
      {item.status !== 'pending' ? (
        <div className="flex flex-col gap-1 rounded-xl bg-[var(--color-surface-hover)] p-3 text-xs">
          <p>{t('privacy.attendedBy', { role: item.attendedByRole ? t(`roles.${pick(['SUPER_ADMIN', 'OPS_ADMIN', 'SUPPORT_ADMIN', 'UI_QA_ADMIN', 'DEVELOPER', 'DESIGN_ADMIN'], item.attendedByRole, 'SUPPORT_ADMIN')}`) : t('platform.none'), at: item.attendedAt ? formatDateTime(item.attendedAt) : t('platform.none') })}</p>
          <p className="break-words">
            <span className="font-semibold">{t('privacy.evidence')}: </span>
            {item.evidence}
          </p>
        </div>
      ) : canWrite ? (
        <Button type="button" variant="outline" className="self-start" onClick={() => onAttend(item)}>
          <Icon name="Check" size="sm" />
          {t('privacy.attend')}
        </Button>
      ) : null}
    </li>
  );
};

const CreateDialog = ({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (item: PrivacyRequest) => void }) => {
  const [form, setForm] = useState<PrivacyInput>(BLANK);
  const run = useCallback((input: PrivacyInput, key: string) => createPrivacy(input, key), []);
  const base = useMutation(run, (item: PrivacyRequest) => {
    setForm(BLANK);
    onDone(item);
  });
  const mutation: MutationState<void> = { ...base, submit: () => base.submit({ ...form, reference: form.reference.trim() }) };
  const referenceOk = form.reference.trim().length >= 3 && form.reference.trim().length <= 120;
  return (
    <FormDialog open={open} onClose={onClose} title={t('privacy.createTitle')} description={t('privacy.createDescription')} submitLabel={t('privacy.submit')} submitIcon="Save" valid={form.tenantId !== '' && referenceOk} mutation={mutation}>
      <TenantPicker value={form.tenantId} onChange={(tenantId) => setForm({ ...form, tenantId })} />
      <FormField label={t('privacy.kindLabel')}>
        <select className={SELECT_CLASSES} value={form.kind} onChange={(event) => setForm({ ...form, kind: pick(PRIVACY_KINDS, event.target.value, 'erasure') })}>
          {PRIVACY_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t(`privacy.kind.${kind}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('privacy.channelLabel')}>
        <select className={SELECT_CLASSES} value={form.channel} onChange={(event) => setForm({ ...form, channel: pick(PRIVACY_CHANNELS, event.target.value, 'email') })}>
          {PRIVACY_CHANNELS.map((channel) => (
            <option key={channel} value={channel}>
              {t(`privacy.channel.${channel}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('privacy.reference')} hint={t('privacy.referenceHint')} error={form.reference !== '' && !referenceOk ? t('privacy.errors.reference') : undefined}>
        <Input value={form.reference} maxLength={120} onChange={(event) => setForm({ ...form, reference: event.target.value })} />
      </FormField>
    </FormDialog>
  );
};

/**
 * Privacidad (patrón 1F «cola de trabajo»): solicitudes de supresión y exportación de datos por negocio (Ley 1581), con su
 * fecha límite legal calculada por el servidor y la evidencia de quien las atendió. Leer exige `privacy:read`; registrar y
 * cerrar, `privacy:write`.
 */
const PrivacyPage = () => {
  usePageTitle('routeTitles.privacy');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('privacy:read');
  const canWrite = can('privacy:write');
  const [status, setStatus] = useState<PrivacyStatus | null>('pending');
  const { data, error, isLoading, isRefreshing, refresh } = useResource(`${RESOURCE.privacy}:${status ?? RESOURCE.all}`, (signal) => fetchPrivacy(status, signal), canRead);
  const [creating, setCreating] = useState(false);
  const [attending, setAttending] = useState<PrivacyRequest | null>(null);
  const [outcome, setOutcome] = useState<'done' | 'rejected'>('done');
  const [notice, setNotice] = useState<string | null>(null);
  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  const runAttend = useCallback((input: { id: string; outcome: 'done' | 'rejected'; evidence: string }, key: string) => attendPrivacy(input.id, { outcome: input.outcome, evidence: input.evidence }, key), []);
  const attend = useMutation(runAttend, () => {
    setAttending(null);
    setNotice(t('privacy.attended'));
    refresh();
  });
  const closedAlready = attend.error instanceof ApiError && attend.error.code === 'request_already_closed';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('routeTitles.privacy')}
        description={t('privacy.subtitle')}
        actions={
          canWrite ? (
            <Button type="button" onClick={() => setCreating(true)}>
              <Icon name="Plus" size="sm" />
              {t('privacy.create')}
            </Button>
          ) : undefined
        }
      />
      <SuccessNotice message={notice} />
      {forbidden ? <EmptyState title={t('privacy.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden ? (
        <div className="max-w-xs">
          <FormField label={t('platform.filterStatus')}>
            <select className={SELECT_CLASSES} value={status ?? ''} onChange={(event) => setStatus(event.target.value === '' ? null : pick(PRIVACY_STATUSES, event.target.value, 'pending'))}>
              <option value="">{t('platform.allStatuses')}</option>
              {PRIVACY_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {t(`privacy.status.${value}`)}
                </option>
              ))}
            </select>
          </FormField>
        </div>
      ) : null}
      {!forbidden && isLoading ? (
        <LoadingRegion className="flex flex-col gap-3">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('privacy.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data ? (
        <>
          <ListToolbar summary={t('platform.count', { count: data.length })} />
          {data.length === 0 ? (
            <EmptyState
              title={t('privacy.empty')}
              icon={<Icon name="EyeOff" size="lg" />}
              {...(canWrite ? { actionLabel: t('privacy.emptyAction'), actionIcon: <Icon name="Plus" size="sm" />, onAction: () => setCreating(true) } : {})}
            />
          ) : (
            <ul className={`grid grid-cols-1 gap-4 lg:grid-cols-2 ${isRefreshing ? 'opacity-70' : ''}`}>
              {data.map((item) => (
                <RequestCard
                  key={item.id}
                  item={item}
                  canWrite={canWrite}
                  onAttend={(request) => {
                    setOutcome('done');
                    attend.reset();
                    setAttending(request);
                  }}
                />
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
          setNotice(t('privacy.created'));
          refresh();
        }}
      />
      <ReasonDialog
        open={attending !== null}
        onClose={() => setAttending(null)}
        critical
        title={t('privacy.attendTitle')}
        description={t('privacy.attendDescription')}
        confirmLabel={t('privacy.submit')}
        confirmIcon="Check"
        reasonLabel={t('privacy.evidenceLabel')}
        mutation={{ ...attend, submit: (evidence) => attend.submit({ id: attending?.id ?? '', outcome, evidence }) }}
        conflict={closedAlready ? <p role="alert" className="text-sm text-[var(--color-warning-text)]">{t('privacy.errors.closed')}</p> : undefined}
      >
        <FormField label={t('privacy.outcome')}>
          <select className={SELECT_CLASSES} value={outcome} onChange={(event) => setOutcome(event.target.value === 'rejected' ? 'rejected' : 'done')}>
            <option value="done">{t('privacy.outcomeDone')}</option>
            <option value="rejected">{t('privacy.outcomeRejected')}</option>
          </select>
        </FormField>
      </ReasonDialog>
    </div>
  );
};

export default PrivacyPage;
