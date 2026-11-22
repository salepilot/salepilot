import { useCallback, useState } from 'react';
import { Badge, EmptyState, Icon, PageHeader, PAGE_WIDTH_CLASSES, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { ErrorState, ListToolbar, LoadingRegion } from '@/shared/ui';
import type { DesignDraft, DesignVersion } from '../api/designSchema';
import { DraftEditor } from '../components/DraftEditor';
import { PublishDialog, RollbackDialog } from '../components/DesignDialogs';
import { VersionsList } from '../components/VersionsList';
import { useDesignDraft, useDesignVersions, useDraftSave, usePublish, useRollback } from '../hooks/useDesign';
import { SKELETON_VERSIONS } from '../lib/design.constants';

/**
 * Design Admin (patrón 1F «página de configuración con secciones»): borrador editable con vista previa, publicar con
 * nota, historial y volver a una versión con motivo. Cada sección carga por separado (esqueleto con alto final en la
 * primera carga; recarga con datos visibles = atenuado). Las escrituras llevan If-Match: 409 ofrece cargar lo más reciente.
 */
const DesignAdminPage = () => {
  usePageTitle('routeTitles.designAdmin');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('design:read');
  const canEdit = can('design:edit_draft');
  const canPublish = can('design:publish');
  const draft = useDesignDraft(canRead);
  const versions = useDesignVersions(canRead);
  const { setData: setDraft, refresh: refreshDraft } = draft;
  const { refresh: refreshVersions } = versions;
  const [notice, setNotice] = useState<string | null>(null);

  const onDraftSaved = useCallback((saved: DesignDraft): void => setDraft(saved), [setDraft]);
  const save = useDraftSave(onDraftSaved);
  const onPublished = useCallback((): void => {
    setNotice(t('design.published'));
    refreshDraft();
    refreshVersions();
  }, [refreshDraft, refreshVersions]);
  const publish = usePublish(onPublished);
  const onRolledBack = useCallback((): void => {
    setNotice(t('design.rollbackDialog.done'));
    refreshVersions();
  }, [refreshVersions]);
  const rollback = useRollback(onRolledBack);

  const reload = useCallback((): void => {
    save.dismiss();
    publish.clearError();
    publish.close();
    rollback.clearError();
    rollback.close();
    refreshDraft();
    refreshVersions();
  }, [save, publish, rollback, refreshDraft, refreshVersions]);

  const kinds = [draft.error, versions.error].map((error) => (error === null ? null : classifyError(error, online)));
  const forbidden = !canRead || kinds.includes('forbidden');
  const active: DesignVersion | undefined = versions.data?.items.find((version) => version.active);
  const isStale = draft.data !== null && active !== undefined && draft.data.baseVersionId !== (active.isDefault ? null : active.id);
  const refreshing = draft.isRefreshing || versions.isRefreshing;

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} flex flex-col gap-6`}>
      <PageHeader
        title={t('routeTitles.designAdmin')}
        description={t('design.subtitle')}
        badges={
          active ? (
            <Badge variant="primary">
              <Icon name="Palette" size="xs" />
              {t('design.activeBadge', { label: active.isDefault ? t('design.activeDefault') : active.id })}
            </Badge>
          ) : null
        }
      />

      {forbidden ? (
        <EmptyState title={t('design.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <p role="status" aria-live="polite" className="sr-only">
            {refreshing ? t('design.updating') : (notice ?? '')}
          </p>
          {notice !== null ? (
            <p className="flex items-center gap-2 rounded-xl bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]" aria-hidden="true">
              <Icon name="CircleCheck" size="sm" />
              {notice}
            </p>
          ) : null}

          {draft.isLoading ? (
            <LoadingRegion>
              <Skeleton className="h-[34rem] rounded-2xl" />
            </LoadingRegion>
          ) : null}
          {draft.error !== null && !draft.isLoading && !draft.isRefreshing ? <ErrorState error={draft.error} title={t('design.loadErrorTitle')} onRetry={draft.refresh} /> : null}
          {draft.data ? (
            <DraftEditor
              key={`${draft.data.version}:${draft.data.updatedAt}`}
              draft={draft.data}
              canEdit={canEdit}
              canPublish={canPublish}
              isStale={isStale}
              baseLabel={draft.data.baseVersionId === null ? t('design.draft.baseDefault') : t('design.draft.baseOf', { id: draft.data.baseVersionId })}
              state={save}
              onPublish={publish.open}
              onReload={reload}
            />
          ) : null}
          {draft.data === null && !draft.isLoading && draft.error === null ? (
            <div className="flex flex-col gap-3">
              <EmptyState
                title={t('design.noDraft.title')}
                description={canEdit ? t('design.noDraft.body') : t('design.noDraft.bodyReadOnly')}
                icon={<Icon name="Palette" size="lg" />}
                {...(canEdit && active
                  ? { actionLabel: save.isSaving ? t('design.noDraft.creating') : t('design.noDraft.create'), actionIcon: <Icon name="Plus" size="sm" />, onAction: () => save.save(active.tokens, 0) }
                  : {})}
              />
              {save.error !== null ? <ErrorState error={save.error} title={t('design.noDraft.errorTitle')} onRetry={() => (active ? save.save(active.tokens, 0) : undefined)} /> : null}
            </div>
          ) : null}

          <section aria-labelledby="design-versions-title" className="flex min-w-0 flex-col gap-3">
            <div>
              <h2 id="design-versions-title" className="text-base font-semibold">
                {t('design.versions.title')}
              </h2>
              <p className="text-sm text-[var(--color-text-muted)]">{t('design.versions.description')}</p>
            </div>
            <ListToolbar isLoading={versions.isLoading} summary={versions.data ? t('design.versions.summary', { count: versions.data.items.length }) : null} />
            {versions.isLoading ? (
              <LoadingRegion>
                <div className="flex flex-col gap-3">
                  {Array.from({ length: SKELETON_VERSIONS }, (_, index) => (
                    <Skeleton key={index} className="h-[7rem] rounded-xl" />
                  ))}
                </div>
              </LoadingRegion>
            ) : null}
            {versions.error !== null && !versions.isLoading && !versions.isRefreshing ? <ErrorState error={versions.error} title={t('design.loadErrorTitle')} onRetry={versions.refresh} /> : null}
            {versions.data && versions.data.items.every((version) => version.isDefault) ? <p className="text-sm text-[var(--color-text-muted)]">{t('design.versions.empty')}</p> : null}
            {versions.data ? <VersionsList items={versions.data.items} canRollback={canPublish} isRefreshing={versions.isRefreshing} onRollback={rollback.open} /> : null}
          </section>

          <PublishDialog state={publish} onReload={reload} />
          <RollbackDialog state={rollback} onReload={reload} />
        </>
      )}
    </div>
  );
};

export default DesignAdminPage;
