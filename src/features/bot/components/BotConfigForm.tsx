import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createBotConfigSchema, type BotConfigFormValues } from '../model/validation';
import type { BotConfigViewModel } from '../api/mappers';
import { useUpdateBotConfig, BotConfigConflictError } from '../api/useBotConfig';
import { BOT_TABS, BOT_TAB_PARAM, BOT_TEST_PATH, EDIT_ROLES, FOCUSABLE_SELECTOR } from '../api/bot.constants';
import { BOT_FIELD_ATTRIBUTE, BOT_FIELD_TAB, BOT_FORM_FIELD_TAB, type BotFieldFocusRequest, type BotFieldKey } from '../model/botFields.constants';
import { toFormValues } from '../model/formValues';
import { Button, Card, Tabs, Dialog, Toast, UnsavedChangesGuard, type TabItem, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { IdentitySection } from './BotConfigSections/IdentitySection';
import { BusinessRulesSection } from './BotConfigSections/BusinessRulesSection';
import { HandoffSection } from './BotConfigSections/HandoffSection';
import { QuickRepliesSection } from './BotConfigSections/QuickRepliesSection';
import { GuardrailsSection } from './BotConfigSections/GuardrailsSection';

interface BotConfigFormProps {
  initialConfig: BotConfigViewModel;
  /** Sin rol confirmado el formulario es de solo lectura. */
  userRole?: string | undefined;
  onFormStateChange?: (isDirty: boolean) => void;
  /** Se llama con los valores completos del formulario en cada cambio (vista previa en vivo). */
  onDraftChange?: (values: BotConfigFormValues) => void;
  /** Borrador con el que se rehidrata el formulario al volver de la prueba. */
  initialValues?: BotConfigFormValues;
  /** Configuración guardada: base para descartar y para saber si hay cambios reales. */
  savedValues?: BotConfigFormValues;
  /** Cambios reales calculados fuera del formulario (el borrador frente a lo guardado). */
  isDirtyOverride?: boolean;
  /** Se llama después de guardar, con los valores enviados y la versión que devolvió el servidor. */
  onSaveSuccess?: (values: BotConfigFormValues, savedConfig: BotConfigViewModel) => void;
  /** Se llama al descartar: el workspace puede limpiar el borrador compartido. */
  onDiscardDraft?: () => void;
  /** Pide saltar a un campo (por ejemplo desde un mensaje del chat de prueba): cambia de pestaña y lo enfoca. */
  focusRequest?: BotFieldFocusRequest | null;
  /** Campo que hay que enfocar al volver de la prueba; se avisa cuando ya se atendió. */
  focusField?: BotFieldKey | null;
  onFocusHandled?: () => void;
}

export const BotConfigForm: React.FC<BotConfigFormProps> = ({
  initialConfig,
  userRole,
  onFormStateChange,
  onDraftChange,
  initialValues,
  savedValues,
  isDirtyOverride,
  onSaveSuccess,
  onDiscardDraft,
  focusRequest,
  focusField,
  onFocusHandled,
}) => {
  const { t } = useTranslation();
  const isReadOnly = !userRole || !EDIT_ROLES.some((role) => role === userRole);
  const [searchParams, setSearchParams] = useSearchParams();
  // La pestaña vive en la dirección: se puede compartir, enlazar desde el resumen y sobrevive a la recarga.
  const activeTab = Object.values(BOT_TABS).find((tab) => tab === searchParams.get(BOT_TAB_PARAM)) ?? BOT_TABS.identity;
  const setActiveTab = React.useCallback((tab: (typeof BOT_TABS)[keyof typeof BOT_TABS]) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (tab === BOT_TABS.identity) next.delete(BOT_TAB_PARAM);
      else next.set(BOT_TAB_PARAM, tab);
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  const [conflictServerConfig, setConflictServerConfig] = useState<BotConfigViewModel | null>(null);
  // La versión para `If-Match` cambia al recargar tras un conflicto o al guardar; no puede quedarse en la inicial.
  const [configVersion, setConfigVersion] = useState(initialConfig.version);
  // Base para descartar cuando se recargó la versión del servidor sin que el padre aún la tenga.
  const [baselineOverride, setBaselineOverride] = useState<BotConfigFormValues | null>(null);
  const [toastMessage, setToastMessage] = useState<{ title: string; type: 'success' | 'error' } | null>(null);
  const updateMutation = useUpdateBotConfig();
  const schema = useMemo(() => createBotConfigSchema(t), [t]);
  const baseValues = useMemo(
    () => baselineOverride ?? savedValues ?? toFormValues(initialConfig),
    [baselineOverride, savedValues, initialConfig],
  );
  const defaultValues = useMemo(() => initialValues ?? baseValues, [initialValues, baseValues]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    control,
    formState: { errors, isDirty: formIsDirty },
  } = useForm<BotConfigFormValues>({ resolver: zodResolver(schema), defaultValues });

  // El workspace conoce el borrador frente a lo guardado; en usos aislados manda el formulario.
  const isDirty = isDirtyOverride ?? formIsDirty;

  useEffect(() => {
    onFormStateChange?.(isDirty);
  }, [isDirty, onFormStateChange]);

  useEffect(() => {
    setConfigVersion(initialConfig.version);
    setBaselineOverride(null);
  }, [initialConfig.version]);

  // Salto a un campo: primero la pestaña y, cuando su contenido ya está montado, el foco.
  const pendingFocus = useRef<BotFieldFocusRequest | null>(null);
  const handledNonce = useRef(0);
  useEffect(() => {
    if (!focusRequest || handledNonce.current === focusRequest.nonce) return;
    handledNonce.current = focusRequest.nonce;
    pendingFocus.current = focusRequest;
    setActiveTab(BOT_FIELD_TAB[focusRequest.field]);
  }, [focusRequest, setActiveTab]);

  // Foco pedido por la dirección (`?focus=`): se conserva hasta que el campo lo atiende.
  useEffect(() => {
    if (!focusField) return;
    pendingFocus.current = { field: focusField, nonce: -1 };
    setActiveTab(BOT_FIELD_TAB[focusField]);
  }, [focusField, setActiveTab]);

  useEffect(() => {
    const request = pendingFocus.current;
    if (!request || BOT_FIELD_TAB[request.field] !== activeTab) return;
    const frame = requestAnimationFrame(() => {
      const container = document.querySelector<HTMLElement>(`[${BOT_FIELD_ATTRIBUTE}="${request.field}"]`);
      if (!container) {
        pendingFocus.current = null;
        onFocusHandled?.();
        return;
      }
      const target = container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (target) {
        target.focus();
        target.scrollIntoView({ block: 'center' });
      } else {
        // Solo lectura: no hay controles activos; se enfoca el bloque para anunciarlo y llevarlo a la vista.
        container.tabIndex = -1;
        container.focus();
        container.scrollIntoView({ block: 'center' });
      }
      pendingFocus.current = null;
      onFocusHandled?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTab, focusRequest, focusField, onFocusHandled]);

  // Suscripción (no render): cada cambio, incluido reset, publica el borrador completo.
  useEffect(() => {
    if (!onDraftChange) return;
    // eslint-disable-next-line react-hooks/incompatible-library
    const subscription = watch(() => onDraftChange(getValues()));
    return () => subscription.unsubscribe();
  }, [watch, getValues, onDraftChange]);

  const onSave = async (values: BotConfigFormValues) => {
    if (isReadOnly) return;
    try {
      const savedConfig = await updateMutation.mutateAsync({
        input: { ...initialConfig, ...values },
        currentVersion: configVersion,
      });
      reset(values);
      setConfigVersion(savedConfig.version);
      setBaselineOverride(values);
      setToastMessage({ title: t('botForm.saveOk'), type: 'success' });
      onSaveSuccess?.(values, savedConfig);
    } catch (error: unknown) {
      if (error instanceof BotConfigConflictError) {
        setConflictServerConfig(error.serverConfig);
      } else {
        setToastMessage({ title: withRequestId(t('botForm.saveError'), error, t('errors.requestId')), type: 'error' });
      }
    }
  };

  // Descartar siempre vuelve a lo guardado, aunque el formulario se haya abierto con un borrador.
  const handleDiscard = () => {
    reset(baseValues);
    onDiscardDraft?.();
  };

  // Con errores en una pestaña oculta, el envío fallaba sin explicación: se lleva a la primera con errores.
  const onInvalid = (invalid: typeof errors) => {
    const firstInvalid = Object.keys(invalid).find((key): key is keyof BotConfigFormValues => key in BOT_FORM_FIELD_TAB);
    if (firstInvalid) setActiveTab(BOT_FORM_FIELD_TAB[firstInvalid]);
    setToastMessage({ title: t('botForm.invalid'), type: 'error' });
  };

  // Tabs entrega un id de texto: solo se acepta una pestaña conocida.
  const handleTabChange = (id: string) => {
    const tab = Object.values(BOT_TABS).find((candidate) => candidate === id);
    if (tab) setActiveTab(tab);
  };

  const handleReloadFromServer = () => {
    if (!conflictServerConfig) return;
    const serverValues = toFormValues(conflictServerConfig);
    reset(serverValues);
    setConfigVersion(conflictServerConfig.version);
    setBaselineOverride(serverValues);
    setConflictServerConfig(null);
    setToastMessage({ title: t('botForm.reloadedOk'), type: 'success' });
  };

  const common = { register, errors, watch, readOnly: isReadOnly };
  const tabItems: TabItem[] = [
    { id: BOT_TABS.identity, label: t('botForm.tabs.identity'), content: <IdentitySection {...common} /> },
    { id: BOT_TABS.rules, label: t('botForm.tabs.rules'), content: <BusinessRulesSection {...common} control={control} /> },
    { id: BOT_TABS.handoff, label: t('botForm.tabs.handoff'), content: <HandoffSection {...common} control={control} /> },
    { id: BOT_TABS.replies, label: t('botForm.tabs.replies'), content: <QuickRepliesSection errors={errors} control={control} readOnly={isReadOnly} /> },
    { id: BOT_TABS.guardrails, label: t('botForm.tabs.guardrails'), content: <GuardrailsSection {...common} control={control} /> },
  ];

  return (
    <form onSubmit={handleSubmit(onSave, onInvalid)} className="space-y-6">
      {isReadOnly && (
        <p role="status" className="p-3 bg-[var(--color-primary-light)] rounded-xl flex items-center gap-2.5 text-xs text-[var(--color-text)]">
          <Icon name="UserCheck" size={16} className="text-[var(--color-primary)] shrink-0" />
          <span>{t('botForm.readOnly')}</span>
        </p>
      )}

      {toastMessage && <Toast title={toastMessage.title} variant={toastMessage.type === 'success' ? 'success' : 'danger'} onClose={() => setToastMessage(null)} />}

      <Card className="p-4 sm:p-6 space-y-6">
        <Tabs items={tabItems} activeTabId={activeTab} onChange={handleTabChange} />

        {!isReadOnly && (
          <div className="sticky bottom-3 z-10 mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]/95 p-3 shadow-sm backdrop-blur">
            <span className="text-xs text-[var(--color-text-muted)]">{isDirty ? t('botForm.pending') : t('botForm.saved')}</span>
            <Button type="submit" variant="primary" isLoading={updateMutation.isPending} disabled={!isDirty} className="gap-1.5 min-w-36">
              <Icon name="Save" size={16} />
              <span>{t('botForm.save')}</span>
            </Button>
          </div>
        )}
      </Card>

      <UnsavedChangesGuard
        isDirty={isDirty && !isReadOnly}
        onDiscard={handleDiscard}
        onSave={handleSubmit(onSave, onInvalid)}
        isSaving={updateMutation.isPending}
        bypassPaths={[BOT_TEST_PATH]}
      />

      <Dialog isOpen={!!conflictServerConfig} onClose={() => setConflictServerConfig(null)} title={t('botForm.conflict.title')} dismissible={false}>
        <div className="space-y-4">
          <p role="alert" className="flex items-center gap-3 text-[var(--color-warning-text)] bg-[var(--color-warning-bg)] p-3.5 rounded-xl text-xs">
            <Icon name="TriangleAlert" size={24} className="shrink-0" />
            <span>{t('botForm.conflict.body')}</span>
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.conflict.hint')}</p>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setConflictServerConfig(null)}>
              <Icon name="Pencil" size={14} />
              <span>{t('botForm.conflict.cancel')}</span>
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleReloadFromServer} className="gap-1.5">
              <Icon name="RefreshCw" size={14} />
              <span>{t('botForm.conflict.reload')}</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </form>
  );
};
