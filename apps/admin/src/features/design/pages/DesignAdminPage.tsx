import { useCallback, useState } from 'react';
import { Button, EmptyState, Icon, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { ApiError, classifyError } from '@/shared/api';
import { useMutation, useOnlineStatus, usePageTitle, useResource } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { RESOURCE, VERSION_CONFLICT_CODE } from '@/shared/lib';
import { ErrorState, LoadingRegion } from '@/shared/ui';
import { fetchActive, fetchDraft, fetchVersions, saveDraft, type DesignDraft, type DesignTokens } from '../api/designApi';
import { DesignPreview } from '../components/DesignPreview';
import { PublishDialog } from '../components/PublishDialog';
import { TokenEditor } from '../components/TokenEditor';
import { VersionHistory } from '../components/VersionHistory';
import { paletteContrast } from '../lib/contrast';
import { PALETTE_KEYS } from '../lib/design.constants';

const Editor = ({ draft, canEdit, canPublish, onSaved, onReload, onPublished }: {
  draft: DesignDraft;
  canEdit: boolean;
  canPublish: boolean;
  onSaved: (draft: DesignDraft) => void;
  onReload: () => void;
  onPublished: () => void;
}) => {
  const [tokens, setTokens] = useState<DesignTokens>(draft.tokens);
  const [publishOpen, setPublishOpen] = useState(false);
  const dirty = JSON.stringify(tokens) !== JSON.stringify(draft.tokens);
  const failing = PALETTE_KEYS.filter((key) => paletteContrast(key, tokens.palette[key])?.passes !== true);
  const run = useCallback((input: DesignTokens) => saveDraft(input, draft.version), [draft.version]);
  const mutation = useMutation(run, onSaved);
  const conflict = mutation.error instanceof ApiError && mutation.error.status === 409 && mutation.error.code === VERSION_CONFLICT_CODE;

  return (
    <div className={RESPONSIVE_GRID.split}>
      <section aria-labelledby="design-editor-title" className="flex flex-col gap-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="design-editor-title" className="text-base font-semibold">
            {t('design.editor.title')}
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {draft.version === 0 ? t('design.editor.notSaved') : t('design.editor.savedAt', { at: formatDateTime(draft.updatedAt) })}
          </p>
        </div>
        {!canEdit ? <p className="rounded-xl bg-[var(--color-surface-subtle)] p-3 text-sm text-[var(--color-text-muted)]">{t('design.editor.readOnly')}</p> : null}
        <TokenEditor tokens={tokens} disabled={!canEdit || mutation.isPending} onChange={setTokens} />
        {failing.length > 0 ? (
          <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--color-danger-text)]/30 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-text)]">
            <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
            {t('design.editor.contrastBlocked')}
          </p>
        ) : null}
        {conflict ? (
          <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
            <p className="font-semibold">{t('design.conflict.title')}</p>
            <p>{t('design.conflict.body')}</p>
            <Button type="button" variant="outline" size="sm" className="self-start" onClick={onReload}>
              <Icon name="RefreshCw" size="sm" />
              {t('design.conflict.reload')}
            </Button>
          </div>
        ) : mutation.error !== null ? (
          <ErrorState error={mutation.error} title={t('design.editor.saveErrorTitle')} onRetry={() => mutation.submit(tokens)} />
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          {canEdit ? (
            <>
              <Button type="button" variant="outline" disabled={!dirty || mutation.isPending} onClick={() => { setTokens(draft.tokens); mutation.reset(); }}>
                <Icon name="Undo2" size="sm" />
                {t('design.editor.discard')}
              </Button>
              <Button type="button" variant="secondary" disabled={!dirty || failing.length > 0 || mutation.isPending || conflict} isLoading={mutation.isPending} onClick={() => mutation.submit(tokens)}>
                <Icon name="Save" size="sm" />
                {mutation.isPending ? t('reason.submitting') : t('design.editor.save')}
              </Button>
            </>
          ) : null}
          {canPublish ? (
            <Button type="button" variant="danger" disabled={dirty || draft.version === 0 || mutation.isPending} onClick={() => setPublishOpen(true)}>
              <Icon name="Rocket" size="sm" />
              {t('design.editor.publish')}
            </Button>
          ) : null}
        </div>
        {canPublish && (dirty || draft.version === 0) ? <p className="text-right text-xs text-[var(--color-text-muted)]">{t('design.editor.publishHint')}</p> : null}
      </section>
      <div className="lg:sticky lg:top-4">
        <DesignPreview tokens={tokens} />
      </div>
      <PublishDialog open={publishOpen} draftVersion={draft.version} onClose={() => setPublishOpen(false)} onConflict={() => { setPublishOpen(false); onReload(); }} onPublished={() => { setPublishOpen(false); onPublished(); }} />
    </div>
  );
};

/**
 * Design Admin (patrón 1F «editor con vista previa e historial»): tokens de un esquema cerrado, contraste AA en vivo,
 * borrador por cuenta con control de versión, publicación con nota y reactivación de versiones anteriores. Leer exige
 * `design:read`; editar, `design:edit_draft`; publicar y reactivar, `design:publish`. El servidor decide siempre.
 */
const DesignAdminPage = () => {
  usePageTitle('routeTitles.designAdmin');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('design:read');
  const draft = useResource(RESOURCE.draft, (signal) => fetchDraft(signal), canRead);
  const active = useResource(RESOURCE.active, (signal) => fetchActive(signal), canRead);
  const versions = useResource(RESOURCE.versions, (signal) => fetchVersions(signal), canRead);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshDraft = draft.refresh;
  const refreshActive = active.refresh;
  const refreshVersions = versions.refresh;
  const reloadAll = useCallback((): void => {
    refreshDraft();
    refreshActive();
    refreshVersions();
  }, [refreshDraft, refreshActive, refreshVersions]);
  const kind = draft.error === null ? null : classifyError(draft.error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.designAdmin')} description={active.data ? t('design.subtitleActive', { note: active.data.note }) : t('design.subtitle')} />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      {forbidden ? <EmptyState title={t('design.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && draft.isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-[30rem] rounded-2xl" />
        </LoadingRegion>
      ) : null}
      {!forbidden && draft.error !== null && !draft.isLoading ? <ErrorState error={draft.error} title={t('design.loadErrorTitle')} onRetry={draft.refresh} /> : null}
      {!forbidden && draft.data ? (
        <Editor
          key={`${draft.data.version}:${draft.data.baseVersionId ?? ''}`}
          draft={draft.data}
          canEdit={can('design:edit_draft')}
          canPublish={can('design:publish')}
          onSaved={(saved: DesignDraft) => {
            draft.apply(saved);
            setNotice(t('design.editor.saved'));
          }}
          onReload={reloadAll}
          onPublished={() => {
            setNotice(t('design.publish.success'));
            reloadAll();
          }}
        />
      ) : null}
      {!forbidden ? (
        <VersionHistory
          versions={versions.data}
          error={versions.error}
          isLoading={versions.isLoading}
          onRetry={versions.refresh}
          canRollback={can('design:publish')}
          onRolledBack={() => {
            setNotice(t('design.history.rolledBack'));
            reloadAll();
          }}
        />
      ) : null}
    </div>
  );
};

export default DesignAdminPage;
