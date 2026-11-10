import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import { previewAppearanceSchema, storeAppearanceSchema } from '@/shared/storefront-theme';
import { isMockingEnabled } from '@/shared/config/env';
import {
  AlertBanner,
  Badge,
  EditorLoadError,
  EditorShell,
  EditorSkeleton,
  EditorWorkspace,
  ErrorState,
  TextLink,
  UnsavedChangesGuard,
} from '@/shared/ui';
import { panelPath } from '@/shared/navigation';
import { safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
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
import { AppearanceEditorSidebar } from '../components/appearance/editor/AppearanceEditorSidebar';
import { AppearanceEditorToolbar } from '../components/appearance/editor/AppearanceEditorToolbar';
import { TASK_PARAM, TASK_PREVIEW_PATH, parseTask, type TaskId } from '../model/appearanceTasks.constants';
import { APPEARANCE_TOUR_STEPS, tourTarget, TOUR_TARGETS } from '../model/appearanceTour.constants';
import { AppearanceHistoryActions } from '../components/appearance/editor/AppearanceHistoryActions';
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
  const [blockedTask, setBlockedTask] = useState<TaskId | null>(null);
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
  const currentTask = parseTask(searchParams.get(TASK_PARAM));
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
  // En móvil la vista previa se abre en la hoja; si no hay dispositivo elegido, se parte del móvil
  // (Escritorio a 1280 px dentro de una hoja de 360 px es ilegible y no es lo que la persona va a revisar).
  const openPreview = () => {
    if (deviceParam === null) setDevice('mobile');
    setPreviewOpen(true);
  };

  // Con una tarea abierta el panel se ensancha para editar cómodo; la vista previa sigue visible al lado.
  const taskOpen = currentTask !== null;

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

  const save = async () => {
    setPublishedNotice(false);
    setRestoredNotice(false);
    const result = await state.saveDraft({ notify: true });
    setBlockedTask(result === 'invalid' ? currentTask : null);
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
    save: async () => {
      await state.saveDraft();
    },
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

  const saveBlockedNotice =
    state.saveBlocked && (currentTask === null || currentTask === blockedTask) ? (
      <AlertBanner
        variant="danger"
        title={t('storeSettings.appearanceEditor.saveBlockedTitle')}
        description={t('storeSettings.appearanceEditor.saveBlockedMessage')}
      />
    ) : null;

  // Si lo publicado no valida, la tienda pública muestra el diseño base: la persona debe enterarse.
  const publishedInvalidNotice =
    settings.status === 'published' && !(isMockingEnabled ? previewAppearanceSchema : storeAppearanceSchema).safeParse(settings.publishedAppearance).success ? (
      <AlertBanner
        variant="warning"
        title={t('storeSettings.appearance.publishedInvalidTitle')}
        description={t('storeSettings.appearance.publishedInvalidMessage')}
      />
    ) : null;

  const sidebar = (isDesktop: boolean) => (
    <AppearanceEditorSidebar
      form={state.form}
      images={state.images}
      canEdit={canEdit}
      errorNotice={
        <>
          {publishedInvalidNotice}
          {errorNotice}
          {saveBlockedNotice}
        </>
      }
      publishedAppearance={settings.publishedAppearance}
      onAiStart={startAi}
      {...(!isDesktop ? { onPreview: openPreview } : {})}
      publish={{
        isDirty: state.isDirty,
        hasUnpublished,
        isSaving: state.isSaving,
        isPublishing: publish.isPending,
        onSave: save,
        onPublish: () => void handlePublish(),
        ...(!isDesktop ? { onPreview: openPreview } : {}),
      }}
    />
  );

  const preview = (inSheet: boolean) => (
    <AppearancePreview
      form={state.form}
      settings={settings}
      localFiles={state.images.localFiles}
      device={device}
      onDeviceChange={setDevice}
      orientations={orientations}
      onOrientationChange={setOrientation}
      showDeviceControl={inSheet}
      {...(currentTask && TASK_PREVIEW_PATH[currentTask] ? { path: TASK_PREVIEW_PATH[currentTask] } : {})}
    />
  );

  return (
    <>
      <EditorShell
        title={t('storeSettings.appearanceEditor.title')}
        backFallback={panelPath.storeSettings()}
        backLabel={t('storeSettings.appearanceEditor.back')}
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
            onSuggestions={() => startAi()}
            historyActions={
              <AppearanceHistoryActions
                form={state.form}
                images={state.images}
                canEdit={canEdit}
                publishedAppearance={settings.publishedAppearance}
                onVersions={() => setVersionsOpen(true)}
              />
            }
            onHelp={startTour}
            statusId={STATUS_ID}
            onPreview={openPreview}
          />
        }
      >
        <EditorWorkspace
          panel={sidebar}
          canvas={preview}
          panelWide={taskOpen}
          canvasLabel={t('storeSettings.appearanceEditor.previewLive')}
          canvasHint={t('storeSettings.appearanceEditor.previewHint')}
          canvasDataAttributes={tourTarget(TOUR_TARGETS.preview)}
          isPreviewOpen={previewOpen}
          onPreviewClose={() => setPreviewOpen(false)}
          previewSheetTitle={t('storeSettings.appearanceEditor.previewSheetTitle')}
        />
      </EditorShell>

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

const EditorChrome: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  return (
    <EditorShell
      title={t('storeSettings.appearanceEditor.title')}
      backFallback={panelPath.storeSettings()}
      backLabel={t('storeSettings.appearanceEditor.back')}
    >
      {children}
    </EditorShell>
  );
};

const EditorLoading: React.FC = () => (
  <EditorChrome>
    <EditorSkeleton />
  </EditorChrome>
);

const EditorLoadFailure: React.FC<{ error: unknown; onRetry: () => void }> = ({ error, onRetry }) => {
  const { t } = useTranslation();
  const status = error instanceof ApiError ? error.status : undefined;
  // Sin permiso, reintentar no sirve: se muestra el aviso de permiso y no el de conexión.
  if (status === 403) {
    return (
      <EditorChrome>
        <EditorLoadError title={t('storeSettings.loadForbidden')} message={t('errors.forbidden')} error={error} />
      </EditorChrome>
    );
  }
  return (
    <EditorChrome>
      <EditorLoadError
        title={t('storeSettings.loadError')}
        message={status === 404 ? t('storeSettings.loadNotFoundMessage') : t('storeSettings.loadErrorMessage')}
        error={error}
        onRetry={onRetry}
      />
    </EditorChrome>
  );
};

/** Editor visual de la tienda a pantalla completa: controles a la izquierda y vista previa real en vivo. */
export const AppearanceEditorPage: React.FC = () => {
  useRouteFocusAndTitle();
  const { data: settings, isLoading, error, refetch } = useStoreSettings();

  if (isLoading) return <EditorLoading />;
  if (error || !settings) return <EditorLoadFailure error={error} onRetry={() => void refetch()} />;

  return <AppearanceEditorContent settings={settings} onReload={() => void refetch()} />;
};
