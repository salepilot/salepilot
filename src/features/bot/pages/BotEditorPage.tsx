import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { useDraftAutosave, useDraftHistory } from '@/shared/hooks';
import { useSession } from '@/shared/session';
import { useFeature } from '@/shared/entitlements';
import { panelPath } from '@/shared/navigation';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import {
  Badge,
  Button,
  DraftVersionsSheet,
  EditorTour,
  EditorLoadError,
  EditorShell,
  EditorSkeleton,
  EditorTaskPanel,
  EditorWorkspace,
  ErrorState,
  Icon,
  IconButton,
  UnsavedChangesGuard,
} from '@/shared/ui';
import type { DraftVersionsLabels, EditorTourLabels } from '@/shared/ui';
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
import { AI_SIMULATOR_FEATURE, EDIT_ROLES, FOCUSABLE_SELECTOR } from '../api/bot.constants';
import { BotSimulator, type SimulatorChatSlots } from '../components/BotSimulator';
import { BotSuggestionsSheet } from '../components/BotSuggestionsSheet';
import { BotTestControls } from '../components/BotTestControls';
import { BusinessRulesSection } from '../components/BotConfigSections/BusinessRulesSection';
import { GuardrailsSection } from '../components/BotConfigSections/GuardrailsSection';
import { HandoffSection } from '../components/BotConfigSections/HandoffSection';
import { IdentitySection } from '../components/BotConfigSections/IdentitySection';
import { QuickRepliesSection } from '../components/BotConfigSections/QuickRepliesSection';
import { areBotValuesEqual } from '../model/botValues';
import { BOT_EDITOR_TASKS, BOT_EDITOR_TASK_PARAM, parseBotEditorTask, type BotEditorTaskId } from '../model/botEditorTasks.constants';
import { BOT_TOUR_STEPS, BOT_TOUR_TARGETS, botTourTarget } from '../model/botEditorTour.constants';
import { BOT_FIELD_ATTRIBUTE, BOT_FIELD_TAB, BOT_FORM_FIELD_TAB, type BotFieldKey } from '../model/botFields.constants';
import { toFormValues } from '../model/formValues';
import { useSimulatorChat } from '../model/useSimulatorChat';
import { createBotConfigSchema, type BotConfigFormValues } from '../model/validation';

const STATUS_ID = 'bot-editor-status';
const CONFLICT_CODE = 'version_conflict';
/** Atajos de teclado (valores de ARIA, no texto visible). */
const UNDO_SHORTCUT = 'Control+Z Meta+Z';
const REDO_SHORTCUT = 'Control+Shift+Z Meta+Shift+Z';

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
  const tourLabels = useMemo<EditorTourLabels>(
    () => ({
      progress: (current, total) => t('botEditor.tour.progress', { current, total }),
      skip: t('botEditor.tour.skip'),
      previous: t('botEditor.tour.previous'),
      next: t('botEditor.tour.next'),
      finish: t('botEditor.tour.finish'),
    }),
    [t],
  );
  const tourSteps = useMemo(() => BOT_TOUR_STEPS.map((step) => ({ ...step, title: t(step.title), body: t(step.body) })), [t]);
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
  const isPublishedStatus = !isDirty && !hasUnpublished;
  const statusBadge = isDirty
    ? t('botEditor.statusBadgeDirty')
    : hasUnpublished
      ? t('botEditor.statusBadgePending')
      : t('botEditor.statusBadgePublished');
  const justPublished = publishedNotice && !isDirty && !hasUnpublished;
  const statusCopy = save.isPending
    ? t('botEditor.statusSaving')
    : justPublished
      ? t('botEditor.publishedNotice')
      : restoredNotice && !isDirty
        ? t('botEditor.restoredNotice')
        : isDirty
          ? t('botEditor.statusDirty')
          : hasUnpublished
            ? t('botEditor.statusPending')
            : t('botEditor.statusPublished');

  const actionError = save.error ?? publish.error;
  const errorNotice = actionError ? (
    <ErrorState
      title={
        save.error
          ? isConflict
            ? t('botEditor.conflictTitle')
            : t('botEditor.saveError')
          : t('botEditor.publishError')
      }
      message={
        save.error
          ? isConflict
            ? t('botEditor.conflictMessage')
            : t('botEditor.saveErrorMessage')
          : t('botEditor.publishErrorMessage')
      }
      error={actionError}
      {...(isConflict ? { onRetry: onReload } : {})}
    />
  ) : null;

  const versionLabels = useMemo<DraftVersionsLabels>(
    () => ({
      title: t('botEditor.versions.title'),
      description: t('botEditor.versions.description'),
      offline: t('botEditor.versions.offline'),
      loading: t('botEditor.versions.loading'),
      errorTitle: t('botEditor.versions.errorTitle'),
      errorMessage: t('botEditor.versions.errorMessage'),
      emptyTitle: t('botEditor.versions.emptyTitle'),
      emptyMessage: t('botEditor.versions.emptyMessage'),
      current: t('botEditor.versions.current'),
      publishedBy: (name) => t('botEditor.versions.publishedBy', { name }),
      restoreFrom: (date) => t('botEditor.versions.restoreFrom', { date }),
      confirmTitle: t('botEditor.versions.confirmTitle'),
      confirmMessage: (date) => t('botEditor.versions.confirmMessage', { date }),
      confirmAction: t('botEditor.versions.confirmAction'),
      cancel: t('botEditor.versions.cancel'),
      restoreError: t('botEditor.versions.restoreError'),
      restoreConflictMessage: t('botEditor.versions.restoreConflictMessage'),
      restoreNotFoundMessage: t('botEditor.versions.restoreNotFoundMessage'),
      restoreErrorMessage: t('botEditor.versions.restoreErrorMessage'),
    }),
    [t],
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

  const panel = (isDesktop: boolean) => {
    const openDefinition = BOT_EDITOR_TASKS.find((task) => task.id === openTask);
    return (
      <div className="space-y-4 p-4 sm:p-6">
        {readOnly && (
          <p role="status" className="flex items-center gap-2.5 rounded-xl bg-[var(--color-primary-light)] p-3 text-xs text-[var(--color-text)]">
            <Icon name="UserCheck" size={16} className="shrink-0 text-[var(--color-primary)]" />
            <span>{t('botEditor.readOnly')}</span>
          </p>
        )}
        {invalidNotice && Object.keys(errors).length > 0 && (
          <p role="alert" className="rounded-xl border border-[var(--color-danger-text)]/20 bg-[var(--color-danger-bg)] p-3 text-xs font-medium text-[var(--color-danger-text)]">
            {t('botEditor.invalid')}
          </p>
        )}
        {errorNotice}
        {openDefinition ? (
          <EditorTaskPanel
            taskId={openDefinition.id}
            title={t(openDefinition.title)}
            hint={t(openDefinition.hint)}
            backLabel={t('botEditor.backToTasks')}
            doneLabel={t('botEditor.done')}
            previewLabel={t('botEditor.previewOpen')}
            headingLevel="h2"
            onClose={() => setTask(null)}
            {...(!isDesktop ? { onPreview: () => setPreviewOpen(true) } : {})}
          >
            {renderSection(openDefinition.id)}
          </EditorTaskPanel>
        ) : (
          <section aria-labelledby="bot-editor-tasks" className="space-y-2" {...botTourTarget(BOT_TOUR_TARGETS.tasks)}>
            <h2 id="bot-editor-tasks" className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              {t('botEditor.tasksTitle')}
            </h2>
            <ul className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              {BOT_EDITOR_TASKS.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => setTask(task.id)}
                    className="flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[var(--color-surface-subtle)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-primary)]"
                  >
                    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-text)]">
                      <Icon name={task.icon} size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[var(--color-text)]">{t(task.title)}</span>
                      <span className="block truncate text-xs text-[var(--color-text-muted)]">{t(task.hint)}</span>
                    </span>
                    {tasksWithErrors.has(task.id) && <Badge variant="danger">{t('botEditor.hasErrors')}</Badge>}
                    <Icon name="ChevronRight" size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  };

  // Lienzo de prueba: el chat y, a su izquierda desde 2xl, los casos y condiciones. Por debajo de 2xl los casos van
  // dentro del propio chat.
  const canvas = () => (
    <div className="flex h-full min-h-0 gap-4">
      <aside className="scroll-thin hidden min-h-0 w-72 shrink-0 overflow-y-auto 2xl:block">
        <BotTestControls config={values} chat={chat} />
      </aside>
      <div className="min-h-0 min-w-0 flex-1">
        <BotSimulator variant="screen" config={values} chat={chat} slots={chatSlots} onEditField={handleEditField} />
      </div>
    </div>
  );

  return (
    <>
      <EditorShell
        title={t('botEditor.title')}
        backFallback={panelPath.botConfig()}
        backLabel={t('botEditor.back')}
        status={
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge variant={isPublishedStatus ? 'success' : 'warning'}>{statusBadge}</Badge>
            <p id={STATUS_ID} role="status" className="sr-only text-xs text-[var(--color-text-muted)] sm:not-sr-only">
              {statusCopy}
            </p>
          </div>
        }
        actions={
          <div role="toolbar" aria-label={t('botEditor.toolbarLabel')} className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" className="lg:hidden" {...botTourTarget(BOT_TOUR_TARGETS.preview)} onClick={() => setPreviewOpen(true)}>
              <Icon name="Eye" size={14} />
              <span>{t('botEditor.previewOpen')}</span>
            </Button>
            <div className="flex items-center">
              <IconButton
                size="sm"
                variant="ghost"
                aria-label={t('botEditor.history.undo')}
                aria-keyshortcuts={UNDO_SHORTCUT}
                disabled={!history.canUndo}
                onClick={history.undo}
                icon={<Icon name="Undo2" size={16} />}
              />
              <IconButton
                size="sm"
                variant="ghost"
                aria-label={t('botEditor.history.redo')}
                aria-keyshortcuts={REDO_SHORTCUT}
                disabled={!history.canRedo}
                onClick={history.redo}
                icon={<Icon name="Redo2" size={16} />}
              />
            </div>
            {canEdit && (
              <IconButton
                size="sm"
                variant="ghost"
                {...botTourTarget(BOT_TOUR_TARGETS.ai)}
                aria-label={t('botEditor.suggestions.open')}
                onClick={() => setSuggestionsOpen(true)}
                icon={<Icon name="Sparkles" size={16} />}
              />
            )}
            <IconButton
              size="sm"
              variant="ghost"
              aria-label={t('botEditor.tour.open')}
              onClick={startTour}
              icon={<Icon name="CircleQuestionMark" size={16} />}
            />
            {canEdit && (
              <IconButton
                size="sm"
                variant="ghost"
                aria-label={t('botEditor.versions.open')}
                onClick={() => setVersionsOpen(true)}
                icon={<Icon name="History" size={16} />}
              />
            )}
            <Button
              type="button"
              size="sm"
              {...botTourTarget(BOT_TOUR_TARGETS.save)}
              variant={isDirty ? 'primary' : 'outline'}
              onClick={() => void saveDraft()}
              isLoading={save.isPending}
              disabled={!canEdit || !isDirty}
            >
              <Icon name="Save" size={14} />
              <span>{t('botEditor.saveDraft')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              {...botTourTarget(BOT_TOUR_TARGETS.publish)}
              variant={!isDirty && hasUnpublished ? 'primary' : 'outline'}
              onClick={() => void handlePublish()}
              isLoading={publish.isPending}
              disabled={!canEdit || isDirty || !hasUnpublished}
              {...(isDirty ? { 'aria-describedby': STATUS_ID } : {})}
            >
              <Icon name="Upload" size={14} />
              <span>{t('botEditor.publish')}</span>
            </Button>
          </div>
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
  const canEdit = EDIT_ROLES.some((role) => role === user?.role);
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
