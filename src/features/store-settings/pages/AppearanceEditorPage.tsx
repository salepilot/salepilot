import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import { Badge, ErrorState, Sheet, Skeleton, TextLink, UnsavedChangesGuard } from '@/shared/ui';
import { safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { useMediaQuery } from '@/shared/hooks';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { usePublishAppearance, useStoreSettings, type StoreSettings } from '../api/useStoreSettings';
import { AppearancePreview } from '../components/appearance/AppearancePreview';
import {
  DEFAULT_PREVIEW_DEVICE,
  DEFAULT_PREVIEW_ORIENTATION,
  isPreviewDevice,
  isPreviewOrientation,
  type AppearancePreviewDevice,
  type AppearancePreviewOrientation,
  type AppearancePreviewOrientations,
  type AppearanceRotatableDevice,
} from '../components/appearance/AppearanceDeviceControl';
import { AppearanceEditorChrome } from '../components/appearance/editor/AppearanceEditorChrome';
import { AppearanceEditorSidebar } from '../components/appearance/editor/AppearanceEditorSidebar';
import { AppearanceEditorToolbar } from '../components/appearance/editor/AppearanceEditorToolbar';
import { TASK_PARAM, parseTask } from '../model/appearanceTasks.constants';
import { APPEARANCE_TOUR_STEPS, tourTarget, TOUR_TARGETS } from '../model/appearanceTour.constants';
import { AppearanceRestoreActions } from '../components/appearance/editor/AppearanceRestoreActions';
import { AppearanceTour } from '../components/appearance/editor/AppearanceTour';
import { useAppearanceGuidance, useUpdateAppearanceGuidance } from '../api/useAppearanceGuidance';
import { AppearanceSuggestionsSheet } from '../components/appearance/editor/AppearanceSuggestionsSheet';
import { AppearanceVersionsSheet } from '../components/appearance/editor/AppearanceVersionsSheet';
import { useCanEditStore } from '../hooks/useCanEditStore';
import { useAppearanceEditorForm } from '../hooks/useAppearanceEditorForm';
import { useAppearanceAutosave } from '../hooks/useAppearanceAutosave';
import { useAppearanceHistory } from '../hooks/useAppearanceHistory';
import { useAppearanceValue } from '../hooks/useAppearanceValue';
import { isSameAppearance } from '../model/appearanceForm';

const STATUS_ID = 'appearance-status';
const DESKTOP_QUERY = '(min-width: 1024px)';
const DEVICE_PARAM = 'device';
const ORIENTATION_PARAM: Readonly<Record<AppearanceRotatableDevice, string>> = {
  tablet: 'tabletOrientation',
  mobile: 'mobileOrientation',
};

interface AppearanceEditorContentProps {
  settings: StoreSettings;
  onReload: () => void;
}

const AppearanceEditorContent: React.FC<AppearanceEditorContentProps> = ({ settings, onReload }) => {
  const { t } = useTranslation();
  const canEdit = useCanEditStore();
  const state = useAppearanceEditorForm(settings);
  const { appearance } = useAppearanceValue(state.form);
  const history = useAppearanceHistory(state.form, appearance, state.historyEpoch, settings.appearance, canEdit);
  const publish = usePublishAppearance();
  const [publishedNotice, setPublishedNotice] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState(false);
  const [seed, setSeed] = useState<{ id: number; prompt: string } | null>(null);
  const [tourRequested, setTourRequested] = useState(false);
  const guidance = useAppearanceGuidance();
  const updateGuidance = useUpdateAppearanceGuidance();
  // Primera visita: el recorrido se ofrece solo una vez; después se relanza desde «Ayuda».
  const [tourDismissed, setTourDismissed] = useState(false);
  const tourOpen = tourRequested || (canEdit && guidance.data?.tourCompleted === false && !tourDismissed);
  const closeTour = () => {
    setTourRequested(false);
    setTourDismissed(true);
    if (guidance.data?.tourCompleted === false) updateGuidance.mutate({ tourCompleted: true });
  };
  // El recorrido empieza en la lista: si hay una tarea abierta, se vuelve a ella para que los pasos tengan destino.
  const startTour = () => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(TASK_PARAM);
        return next;
      },
      { replace: true },
    );
    setTourRequested(true);
  };
  const startAi = (prompt?: string) => {
    if (prompt) setSeed((current) => ({ id: (current?.id ?? 0) + 1, prompt }));
    setSuggestionsOpen(true);
  };
  // El dispositivo y la orientación de la vista previa viajan en la URL para sobrevivir a la recarga.
  const [searchParams, setSearchParams] = useSearchParams();
  const deviceParam = searchParams.get(DEVICE_PARAM);
  const device: AppearancePreviewDevice = isPreviewDevice(deviceParam) ? deviceParam : DEFAULT_PREVIEW_DEVICE;
  // Cada dispositivo guarda su propia orientación: girar uno no cambia la de los demás.
  const readOrientation = (target: AppearanceRotatableDevice): AppearancePreviewOrientation => {
    const value = searchParams.get(ORIENTATION_PARAM[target]);
    return isPreviewOrientation(value) ? value : DEFAULT_PREVIEW_ORIENTATION;
  };
  const orientations: AppearancePreviewOrientations = { tablet: readOrientation('tablet'), mobile: readOrientation('mobile') };
  const setDevice = (next: AppearancePreviewDevice) =>
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (next === DEFAULT_PREVIEW_DEVICE) params.delete(DEVICE_PARAM);
        else params.set(DEVICE_PARAM, next);
        return params;
      },
      { replace: true },
    );
  const setOrientation = (target: AppearanceRotatableDevice, next: AppearancePreviewOrientation) =>
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (next === DEFAULT_PREVIEW_ORIENTATION) params.delete(ORIENTATION_PARAM[target]);
        else params.set(ORIENTATION_PARAM[target], next);
        return params;
      },
      { replace: true },
    );
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  // Con una tarea abierta el panel se ensancha para editar cómodo; la vista previa sigue visible al lado.
  const taskOpen = parseTask(searchParams.get(TASK_PARAM)) !== null;

  const hasUnpublished = !isSameAppearance(settings.appearance, settings.publishedAppearance);
  const isPublishedStatus = !state.isDirty && !hasUnpublished;
  const statusBadge = state.isDirty
    ? t('storeSettings.appearance.statusBadgeDirty')
    : hasUnpublished
      ? t('storeSettings.appearance.statusBadgePending')
      : t('storeSettings.appearance.statusBadgePublished');
  const statusText = state.isSaving
    ? t('storeSettings.appearanceEditor.statusSaving')
    : state.isDirty
    ? state.hasPendingImages
      ? t('storeSettings.appearanceEditor.statusImagePending')
      : t('storeSettings.appearance.statusDirty')
    : hasUnpublished
      ? t('storeSettings.appearance.statusPending')
      : t('storeSettings.appearance.statusPublished');
  const justPublished = publishedNotice && !state.isDirty && !hasUnpublished;
  const justRestored = restoredNotice && !state.isDirty;
  const statusCopy = justPublished
    ? t('storeSettings.appearance.publishedNotice')
    : justRestored
      ? t('storeSettings.appearanceEditor.restoredNotice')
      : statusText;
  const storeUrl = settings.status === 'published' ? safeExternalUrl(settings.publicUrl) : null;

  const save = () => {
    setPublishedNotice(false);
    setRestoredNotice(false);
    void state.saveDraft();
  };

  const handlePublish = async () => {
    setPublishedNotice(false);
    setRestoredNotice(false);
    try {
      await publish.mutateAsync();
      setPublishedNotice(true);
    } catch {
      // El error queda en publish.error y se muestra en el panel de controles.
    }
  };

  const isConflict = state.saveError instanceof ApiError && state.saveError.code === 'version_conflict';

  useAppearanceAutosave({
    appearance,
    isDirty: state.isDirty,
    isSaving: state.isSaving,
    canEdit,
    hasPendingImages: state.hasPendingImages,
    isConflict,
    save: state.saveDraft,
  });
  const actionError = state.saveError ?? publish.error;
  const errorNotice = actionError ? (
    <ErrorState
      title={
        state.saveError
          ? isConflict
            ? t('storeSettings.form.conflictTitle')
            : t('storeSettings.appearanceEditor.saveError')
          : t('storeSettings.appearance.publishError')
      }
      message={
        state.saveError
          ? isConflict
            ? t('storeSettings.form.conflictMessage')
            : t('storeSettings.appearanceEditor.saveErrorMessage')
          : t('storeSettings.appearance.publishErrorMessage')
      }
      error={actionError}
      {...(isConflict ? { onRetry: onReload } : {})}
    />
  ) : null;

  const sidebar = (
    <AppearanceEditorSidebar
      form={state.form}
      images={state.images}
      canEdit={canEdit}
      errorNotice={errorNotice}
      onAiStart={startAi}
      {...(!isDesktop ? { onPreview: () => setPreviewOpen(true) } : {})}
      publish={{
        isDirty: state.isDirty,
        hasUnpublished,
        isSaving: state.isSaving,
        isPublishing: publish.isPending,
        onSave: save,
        onPublish: () => void handlePublish(),
        ...(!isDesktop ? { onPreview: () => setPreviewOpen(true) } : {}),
      }}
    />
  );

  const preview = (showDeviceControl: boolean) => (
    <AppearancePreview
      form={state.form}
      settings={settings}
      localFiles={state.images.localFiles}
      device={device}
      onDeviceChange={setDevice}
      orientations={orientations}
      onOrientationChange={setOrientation}
      showDeviceControl={showDeviceControl}
    />
  );

  return (
    <>
      <AppearanceEditorChrome
        status={
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge variant={isPublishedStatus ? 'success' : 'warning'}>{statusBadge}</Badge>
            <p id={STATUS_ID} role="status" className="sr-only text-xs text-[var(--color-text-muted)] sm:not-sr-only">
              {statusCopy}
            </p>
            {justPublished && storeUrl && (
              <TextLink href={storeUrl} external standalone trailingIcon="ExternalLink" className="text-xs font-semibold">
                {t('storeSettings.appearanceEditor.viewStore')}
              </TextLink>
            )}
          </div>
        }
        actions={
          <AppearanceEditorToolbar
            device={device}
            onDeviceChange={setDevice}
            orientations={orientations}
            onOrientationChange={setOrientation}
            isDirty={state.isDirty}
            hasUnpublished={hasUnpublished}
            isSaving={state.isSaving}
            isPublishing={publish.isPending}
            canEdit={canEdit}
            canUndo={history.canUndo}
            canRedo={history.canRedo}
            onUndo={history.undo}
            onRedo={history.redo}
            onSave={save}
            onPublish={() => void handlePublish()}
            onVersions={() => setVersionsOpen(true)}
            onSuggestions={() => startAi()}
            restoreActions={
              canEdit ? (
                <AppearanceRestoreActions form={state.form} images={state.images} canEdit={canEdit} publishedAppearance={settings.publishedAppearance} />
              ) : null
            }
            onHelp={startTour}
            statusId={STATUS_ID}
            {...(!isDesktop ? { onPreview: () => setPreviewOpen(true) } : {})}
          />
        }
      >
        {isDesktop ? (
          <>
            <aside
              className={`shrink-0 overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] motion-reduce:transition-none ${
                taskOpen ? "w-[26rem] xl:w-[34rem]" : "w-[22rem] xl:w-[24rem]"
              }`}
            >
              {sidebar}
            </aside>
            <section {...tourTarget(TOUR_TARGETS.preview)} className="min-w-0 flex-1 overflow-hidden p-4 xl:p-6">
              <div className="mx-auto flex h-full max-w-[1400px] flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                    {t('storeSettings.appearanceEditor.previewLive')}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceEditor.previewHint')}</p>
                </div>
                <div className="min-h-0 flex-1">{preview(false)}</div>
              </div>
            </section>
          </>
        ) : (
          <div className="w-full overflow-y-auto bg-[var(--color-surface)]">{sidebar}</div>
        )}
      </AppearanceEditorChrome>

      <Sheet
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={t('storeSettings.appearanceEditor.previewSheetTitle')}
        ariaLabel={t('storeSettings.appearanceEditor.previewSheetTitle')}
        position="bottom"
      >
        <div className="h-[60vh] min-h-[20rem]">{preview(true)}</div>
      </Sheet>

      <AppearanceSuggestionsSheet isOpen={suggestionsOpen} onClose={() => setSuggestionsOpen(false)} form={state.form} seed={seed} />

      {tourOpen && <AppearanceTour steps={APPEARANCE_TOUR_STEPS} onFinish={closeTour} onSkip={closeTour} />}

      <AppearanceVersionsSheet
        isOpen={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        settingsVersion={settings.version}
        onRestored={() => {
          setPublishedNotice(false);
          setRestoredNotice(true);
        }}
      />

      <p role="status" className="sr-only">
        {history.announcement}
      </p>

      <UnsavedChangesGuard
        isDirty={state.isDirty}
        onDiscard={state.discard}
        onSave={save}
        isSaving={state.isSaving}
        showBanner={false}
      />
    </>
  );
};

const EditorLoading: React.FC = () => {
  const { t } = useTranslation();
  return (
    <AppearanceEditorChrome>
      <div className="flex w-full min-h-0" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <div className="hidden w-[22rem] shrink-0 space-y-4 border-r border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:block xl:w-[24rem]">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
        <div className="min-w-0 flex-1 p-4 xl:p-6">
          <Skeleton className="h-[70vh] w-full rounded-2xl" />
        </div>
      </div>
    </AppearanceEditorChrome>
  );
};

const EditorLoadError: React.FC<{ error: unknown; onRetry: () => void }> = ({ error, onRetry }) => {
  const { t } = useTranslation();
  return (
    <AppearanceEditorChrome>
      <div className="mx-auto w-full max-w-xl self-center p-6">
        <ErrorState
          title={t('storeSettings.loadError')}
          message={t('storeSettings.loadErrorMessage')}
          error={error}
          onRetry={onRetry}
        />
      </div>
    </AppearanceEditorChrome>
  );
};

/** Editor visual de la tienda a pantalla completa: controles a la izquierda y vista previa real en vivo. */
export const AppearanceEditorPage: React.FC = () => {
  useRouteFocusAndTitle();
  const { data: settings, isLoading, error, refetch } = useStoreSettings();

  if (isLoading) return <EditorLoading />;
  if (error || !settings) return <EditorLoadError error={error} onRetry={() => void refetch()} />;

  return <AppearanceEditorContent settings={settings} onReload={() => void refetch()} />;
};
