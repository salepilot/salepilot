import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createBotConfigSchema, type BotConfigFormValues } from '../model/validation';
import type { BotConfigViewModel } from '../api/mappers';
import { useUpdateBotConfig, BotConfigConflictError } from '../api/useBotConfig';
import { BOT_TABS, BOT_TAB_PARAM, EDIT_ROLES, FOCUSABLE_SELECTOR } from '../api/bot.constants';
import { BOT_FIELD_ATTRIBUTE, BOT_FIELD_TAB, BOT_FORM_FIELD_TAB, type BotFieldFocusRequest } from '../model/botFields.constants';
import { toFormValues } from '../model/formValues';
import { Button, Card, Tabs, Dialog, Toast, type TabItem, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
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
  /** Pide saltar a un campo (por ejemplo desde un mensaje del chat de prueba): cambia de pestaña y lo enfoca. */
  focusRequest?: BotFieldFocusRequest | null;
}

export const BotConfigForm: React.FC<BotConfigFormProps> = ({ initialConfig, userRole, onFormStateChange, onDraftChange, focusRequest }) => {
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
  const [toastMessage, setToastMessage] = useState<{ title: string; type: 'success' | 'error' } | null>(null);
  const updateMutation = useUpdateBotConfig();
  const schema = useMemo(() => createBotConfigSchema(t), [t]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    control,
    formState: { errors, isDirty },
  } = useForm<BotConfigFormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(initialConfig) });

  useEffect(() => {
    onFormStateChange?.(isDirty);
  }, [isDirty, onFormStateChange]);

  // Salto a un campo: primero la pestaña y, cuando su contenido ya está montado, el foco.
  const pendingFocus = useRef<BotFieldFocusRequest | null>(null);
  const handledNonce = useRef(0);
  useEffect(() => {
    if (!focusRequest || handledNonce.current === focusRequest.nonce) return;
    handledNonce.current = focusRequest.nonce;
    pendingFocus.current = focusRequest;
    setActiveTab(BOT_FIELD_TAB[focusRequest.field]);
  }, [focusRequest, setActiveTab]);

  useEffect(() => {
    const request = pendingFocus.current;
    if (!request || BOT_FIELD_TAB[request.field] !== activeTab) return;
    pendingFocus.current = null;
    const frame = requestAnimationFrame(() => {
      const container = document.querySelector<HTMLElement>(`[${BOT_FIELD_ATTRIBUTE}="${request.field}"]`);
      if (!container) return;
      const target = container.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (target) {
        target.focus();
        target.scrollIntoView({ block: 'center' });
        return;
      }
      // Solo lectura: no hay controles activos; se enfoca el bloque para anunciarlo y llevarlo a la vista.
      container.tabIndex = -1;
      container.focus();
      container.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTab, focusRequest]);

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
      await updateMutation.mutateAsync({ input: { ...initialConfig, ...values }, currentVersion: initialConfig.version });
      reset(values);
      setToastMessage({ title: t('botForm.saveOk'), type: 'success' });
    } catch (error: unknown) {
      if (error instanceof BotConfigConflictError) {
        setConflictServerConfig(error.serverConfig);
      } else {
        setToastMessage({ title: withRequestId(t('botForm.saveError'), error, t('errors.requestId')), type: 'error' });
      }
    }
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
    reset(toFormValues(conflictServerConfig));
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
          <div className="pt-4 border-t border-[var(--color-border)] flex items-center justify-between gap-4">
            <span className="text-xs text-[var(--color-text-muted)]">{isDirty ? t('botForm.pending') : t('botForm.saved')}</span>
            <Button type="submit" variant="primary" isLoading={updateMutation.isPending} disabled={!isDirty} className="gap-1.5 min-w-36">
              <Icon name="Save" size={16} />
              <span>{t('botForm.save')}</span>
            </Button>
          </div>
        )}
      </Card>

      <UnsavedChangesGuard isDirty={isDirty && !isReadOnly} onDiscard={() => reset()} onSave={handleSubmit(onSave, onInvalid)} isSaving={updateMutation.isPending} />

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
