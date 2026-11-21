import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { useDraftAutosave, useDraftHistory } from '@/shared/hooks';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { useFeature } from '@/shared/entitlements';
import { panelPath } from '@/shared/navigation';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import {
  DraftVersionsSheet,
  EditorTour,
  EditorLoadError,
  EditorShell,
  EditorSkeleton,
  EditorWorkspace,
  UnsavedChangesGuard,
} from '@/shared/ui';
import {
  useBotConfigDraft,
  useBotConfigVersions,
  usePublishBotConfig,
  useRestoreBotVersion,
  useSaveBotDraft,
  type BotDraftState,
} from '../api/useBotConfigDraft';
import { useBotGuidance, useUpdateBotGuidance } from '../api/useBotAssist';
import { useSimulateBotReply } from '../api/useSimulateBotReply';
import { AI_SIMULATOR_FEATURE, FOCUSABLE_SELECTOR } from '../api/bot.constants';
import type { SimulatorChatSlots } from '../components/BotSimulator';
import { BotSuggestionsSheet } from '../components/BotSuggestionsSheet';
import { BotEditorCanvas } from '../components/editor/BotEditorCanvas';
import { BotEditorErrorNotice } from '../components/editor/BotEditorErrorNotice';
import { BotEditorPanel } from '../components/editor/BotEditorPanel';
import { BotEditorStatus } from '../components/editor/BotEditorStatus';
import { BotEditorToolbar } from '../components/editor/BotEditorToolbar';
import { BusinessRulesSection } from '../components/BotConfigSections/BusinessRulesSection';
import { GuardrailsSection } from '../components/BotConfigSections/GuardrailsSection';
import { HandoffSection } from '../components/BotConfigSections/HandoffSection';
import { IdentitySection } from '../components/BotConfigSections/IdentitySection';
import { QuickRepliesSection } from '../components/BotConfigSections/QuickRepliesSection';
import { areBotValuesEqual } from '../model/botValues';
import { BOT_EDITOR_TASK_PARAM, parseBotEditorTask, type BotEditorTaskId } from '../model/botEditorTasks.constants';
import { BOT_TOUR_TARGETS, botTourTarget } from '../model/botEditorTour.constants';
import { BOT_FIELD_ATTRIBUTE, BOT_FIELD_TAB, BOT_FORM_FIELD_TAB, type BotFieldKey } from '../model/botFields.constants';
import { toFormValues } from '../model/formValues';
import { useBotEditorLabels } from '../model/useBotEditorLabels';
import { useSimulatorChat } from '../model/useSimulatorChat';
import { createBotConfigSchema, type BotConfigFormValues } from '../model/validation';

const CONFLICT_CODE = 'version_conflict';

interface BotEditorContentProps {
  state: BotDraftState;
  canEdit: boolean;
  chatSlots: SimulatorChatSlots;
  onReload: () => void;
}

const BotEditorContent: React.FC<BotEditorContentProps> = ({ state, canEdit, chatSlots, onReload }) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const save = useSaveBotDraft();
  const publish = usePublishBotConfig();
  const restore = useRestoreBotVersion();
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishedNotice, setPublishedNotice] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState(false);
  const versions = useBotConfigVersions(versionsOpen);

  const schema = useMemo(() => createBotConfigSchema(t), [t]);
  const form = useForm<BotConfigFormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(state.draft) });
  const {
    register,
    control,
    watch,
    setValue,
    reset,
    getValues,
    trigger,
    formState: { errors, isDirty },
  } = form;
  // eslint-disable-next-line react-hooks/incompatible-library
  const values = watch();

  // Lo que se envió al guardar: si se siguió editando mientras el servidor respondía, se conserva lo escrito.
  const sentRef = useRef<BotConfigFormValues | null>(null);
  // Cambia cuando el borrador llega del servidor por otra vía que nuestro guardado (carga, restaurar versión).
  const [historyEpoch, setHistoryEpoch] = useState(0);
  useEffect(() => {
    const sent = sentRef.current;
    sentRef.current = null;
    if (sent && !areBotValuesEqual(getValues(), sent)) {
      reset(toFormValues(state.draft), { keepValues: true });
      return;
    }
    reset(toFormValues(state.draft));
    if (!sent) setHistoryEpoch((epoch) => epoch + 1);
  }, [state.version, state.draft, reset, getValues]);

  // Deshacer y rehacer: aplican el valor sin tocar la base de comparación, así «sin guardar» sigue siendo real.
  const applyHistoryValue = useCallback(
    (value: BotConfigFormValues) => {
      reset(value, { keepDefaultValues: true });
      void trigger();
    },
    [reset, trigger],
  );
  const history = useDraftHistory({
    current: values,
    resetKey: historyEpoch,
    resetValue: toFormValues(state.draft),
    enabled: canEdit,
    apply: applyHistoryValue,
    announceUndo: t('botEditor.history.undoDone'),
    announceRedo: t('botEditor.history.redoDone'),
  });

  const [invalidNotice, setInvalidNotice] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [tourRequested, setTourRequested] = useState(false);
  const [tourDismissed, setTourDismissed] = useState(false);
  const guidance = useBotGuidance();
  const updateGuidance = useUpdateBotGuidance();
  // Primera visita: el recorrido se ofrece solo una vez; después se relanza desde «Ayuda».
  const tourOpen = tourRequested || (canEdit && guidance.data?.tourCompleted === false && !tourDismissed);
  const closeTour = () => {
    setTourRequested(false);
    setTourDismissed(true);
    if (guidance.data?.tourCompleted === false) updateGuidance.mutate({ tourCompleted: true });
  };
  const { tourLabels, tourSteps, versionLabels } = useBotEditorLabels();
  const openTask = parseBotEditorTask(searchParams.get(BOT_EDITOR_TASK_PARAM));
  const setTask = useCallback(
    (task: BotEditorTaskId | null) =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (task) next.set(BOT_EDITOR_TASK_PARAM, task);
        else next.delete(BOT_EDITOR_TASK_PARAM);
        return next;
      },
      { replace: true },
    ),
    [setSearchParams],
  );

  // El recorrido empieza en la lista: si hay una tarea abierta, se vuelve a ella para que los pasos tengan destino.
  const startTour = () => {
    setTask(null);
    setTourRequested(true);
  };

  // `explicit`: guardado pedido por la persona. El autoguardado nunca la mueve de tarea ni la interrumpe.
  const saveDraft = useCallback(async (explicit = true) => {
    setPublishedNotice(false);
    setRestoredNotice(false);
    if (!(await trigger())) {
      if (!explicit) return;
      // Con errores, se lleva a la primera tarea que los tiene en lugar de fallar en silencio.
      const parsed = schema.safeParse(getValues());
      const firstField = parsed.success ? undefined : parsed.error.issues[0]?.path[0];
      const firstTask = Object.entries(BOT_FORM_FIELD_TAB).find(([field]) => field === firstField)?.[1];
      if (firstTask) setTask(firstTask);
      setInvalidNotice(true);
      return;
    }
    setInvalidNotice(false);
    const sent = getValues();
    sentRef.current = sent;
    try {
      await save.mutateAsync({ version: state.version, config: { ...state.draft, ...sent } });
    } catch {
      sentRef.current = null;
      // El error queda en save.error y se muestra en el panel.
    }
  }, [trigger, getValues, save, state.version, state.draft, schema, setTask]);
  const autosave = useCallback(() => saveDraft(false), [saveDraft]);

  const handlePublish = async () => {
    setPublishedNotice(false);
    setRestoredNotice(false);
    try {
      await publish.mutateAsync();
      setPublishedNotice(true);
    } catch {
      // El error queda en publish.error y se muestra en el panel.
    }
  };

  const isConflict = save.error instanceof ApiError && save.error.code === CONFLICT_CODE;
  useDraftAutosave({ value: values, isDirty, isSaving: save.isPending, canEdit, isBlocked: isConflict, save: autosave });

  // La prueba usa el borrador del formulario: lo que se escribe se prueba al instante, sin publicar.
  const aiFeature = useFeature(AI_SIMULATOR_FEATURE);
  const aiPort = useSimulateBotReply();
  const chat = useSimulatorChat(values, aiFeature.allowed ? aiPort : undefined);

  // Desde un mensaje del bot se salta a la tarea y al campo que lo decide, sin recargar la pantalla.
  const handleEditField = (field: BotFieldKey) => {
    setPreviewOpen(false);
    setTask(BOT_FIELD_TAB[field]);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const container = document.querySelector<HTMLElement>(`[${BOT_FIELD_ATTRIBUTE}="${field}"]`);
        const target = container?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
        target?.focus();
        target?.scrollIntoView({ block: 'center' });
      }),
    );
  };
  const tasksWithErrors = new Set(
    Object.entries(BOT_FORM_FIELD_TAB)
      .filter(([field]) => field in errors)
      .map(([, task]) => task),
  );

  const hasUnpublished = state.hasUnpublished;

  const errorNotice = (
    <BotEditorErrorNotice saveError={save.error} publishError={publish.error} isConflict={isConflict} onReload={onReload} />
  );

  const readOnly = !canEdit;
  const common = { register, errors, watch, readOnly };
  const renderSection = (task: BotEditorTaskId): React.ReactNode => {
    switch (task) {
      case 'identity':
        return <IdentitySection {...common} onApplySector={({ tone, welcomeMessage }) => {
          setValue('tone', tone, { shouldDirty: true, shouldValidate: true });
          if (welcomeMessage) setValue('welcomeMessage', welcomeMessage, { shouldDirty: true, shouldValidate: true });
        }} />;
      case 'rules':
        return <BusinessRulesSection {...common} control={control} />;
      case 'handoff':
        return <HandoffSection {...common} control={control} />;
      case 'replies':
        return <QuickRepliesSection errors={errors} control={control} readOnly={readOnly} />;
      case 'guardrails':
        return <GuardrailsSection {...common} control={control} />;
    }
  };

  const panel = (isDesktop: boolean) => (
    <BotEditorPanel
      isDesktop={isDesktop}
      readOnly={readOnly}
      showInvalidNotice={invalidNotice && Object.keys(errors).length > 0}
      errorNotice={errorNotice}
      openTask={openTask}
      tasksWithErrors={tasksWithErrors}
      renderSection={renderSection}
      onSelectTask={setTask}
      onPreview={() => setPreviewOpen(true)}
    />
  );

  const canvas = () => <BotEditorCanvas values={values} chat={chat} chatSlots={chatSlots} onEditField={handleEditField} />;

  return (
    <>
      <EditorShell
        title={t('botEditor.title')}
        backFallback={panelPath.botConfig()}
        backLabel={t('botEditor.back')}
        status={
          <BotEditorStatus
            isDirty={isDirty}
            hasUnpublished={hasUnpublished}
            isSaving={save.isPending}
            publishedNotice={publishedNotice}
            restoredNotice={restoredNotice}
          />
        }
        actions={
          <BotEditorToolbar
            canEdit={canEdit}
            isDirty={isDirty}
            hasUnpublished={hasUnpublished}
            isSaving={save.isPending}
            isPublishing={publish.isPending}
            history={history}
            onPreview={() => setPreviewOpen(true)}
            onSuggestions={() => setSuggestionsOpen(true)}
            onTour={startTour}
            onVersions={() => setVersionsOpen(true)}
            onSave={() => void saveDraft()}
            onPublish={() => void handlePublish()}
          />
        }
      >
        <EditorWorkspace
          panel={panel}
          canvas={canvas}
          panelWide={openTask !== null}
          canvasLabel={t('botEditor.previewLive')}
          canvasHint={t('botEditor.previewHint')}
          canvasDataAttributes={botTourTarget(BOT_TOUR_TARGETS.preview)}
          isPreviewOpen={previewOpen}
          onPreviewClose={() => setPreviewOpen(false)}
          previewSheetTitle={t('botEditor.previewSheetTitle')}
        />
      </EditorShell>

      <BotSuggestionsSheet isOpen={suggestionsOpen} onClose={() => setSuggestionsOpen(false)} values={values} setValue={setValue} />

      {tourOpen && <EditorTour steps={tourSteps} labels={tourLabels} onFinish={closeTour} onSkip={closeTour} />}

      <DraftVersionsSheet
        isOpen={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        labels={versionLabels}
        versions={{ data: versions.data, isLoading: versions.isLoading, error: versions.error, refetch: () => void versions.refetch() }}
        restore={{
          mutateAsync: (versionId) => restore.mutateAsync({ versionId, version: state.version }),
          error: restore.error,
          isPending: restore.isPending,
          reset: restore.reset,
        }}
        onRestored={() => {
          setPublishedNotice(false);
          setRestoredNotice(true);
        }}
      />

      <p role="status" className="sr-only">
        {history.announcement}
      </p>

      <UnsavedChangesGuard
        isDirty={isDirty && canEdit}
        onDiscard={() => reset(toFormValues(state.draft))}
        onSave={() => void saveDraft()}
        isSaving={save.isPending}
        showBanner={false}
      />
    </>
  );
};

interface BotEditorPageProps {
  /** Mensajes y composer del chat real (los aporta la capa de aplicación). */
  chatSlots: SimulatorChatSlots;
}

const EditorChrome: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  return (
    <EditorShell title={t('botEditor.title')} backFallback={panelPath.botConfig()} backLabel={t('botEditor.back')}>
      {children}
    </EditorShell>
  );
};

/**
 * Editor del bot a pantalla completa (patrón P11): tareas a la izquierda y prueba en vivo del borrador. Guardar el
 * borrador y publicar son dos pasos; el bot en vivo solo usa lo publicado.
 */
export const BotEditorPage: React.FC<BotEditorPageProps> = ({ chatSlots }) => {
  const { t } = useTranslation();
  useRouteFocusAndTitle();
  const { user } = useSession();
  // Misma fuente que el resumen del bot: la matriz de permisos (el servidor decide de todos modos).
  const canEdit = can(user?.role, 'bot:write');
  const { data: state, isLoading, error, refetch } = useBotConfigDraft();

  if (isLoading) {
    return (
      <EditorChrome>
        <EditorSkeleton />
      </EditorChrome>
    );
  }
  if (error || !state) {
    return (
      <EditorChrome>
        <EditorLoadError
          title={t('botEditor.loadError')}
          message={t('botEditor.loadErrorMessage')}
          error={error}
          onRetry={() => void refetch()}
        />
      </EditorChrome>
    );
  }
  return <BotEditorContent state={state} canEdit={canEdit} chatSlots={chatSlots} onReload={() => void refetch()} />;
};
