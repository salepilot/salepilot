import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { botConfigValidationSchema, type BotConfigFormValues } from '../model/validation';
import type { BotConfigViewModel } from '../api/mappers';
import { useUpdateBotConfig, BotConfigConflictError } from '../api/useBotConfig';
import { Button, Card, Tabs, Dialog, Toast, type TabItem } from '@/shared/ui';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import { IdentitySection } from './BotConfigSections/IdentitySection';
import { BusinessRulesSection } from './BotConfigSections/BusinessRulesSection';
import { HandoffSection } from './BotConfigSections/HandoffSection';
import { QuickRepliesSection } from './BotConfigSections/QuickRepliesSection';
import { GuardrailsSection } from './BotConfigSections/GuardrailsSection';
import { Save, AlertTriangle, RefreshCw, UserCheck } from 'lucide-react';

interface BotConfigFormProps {
  initialConfig: BotConfigViewModel;
  userRole?: string;
  onFormStateChange?: (isDirty: boolean) => void;
}

export const BotConfigForm: React.FC<BotConfigFormProps> = ({
  initialConfig,
  userRole = 'owner',
  onFormStateChange,
}) => {
  const isReadOnly = !['owner', 'admin'].includes(userRole);
  const [activeTab, setActiveTab] = useState('identity');
  const [conflictServerConfig, setConflictServerConfig] = useState<BotConfigViewModel | null>(null);
  const [toastMessage, setToastMessage] = useState<{ title: string; type: 'success' | 'error' } | null>(null);

  const updateMutation = useUpdateBotConfig();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    control,
    formState: { errors, isDirty },
  } = useForm<BotConfigFormValues>({
    resolver: zodResolver(botConfigValidationSchema),
    defaultValues: {
      botName: initialConfig.botName,
      tone: initialConfig.tone,
      language: initialConfig.language,
      welcomeMessage: initialConfig.welcomeMessage,
      shippingPolicy: initialConfig.shippingPolicy,
      returnPolicy: initialConfig.returnPolicy,
      outsideHoursMessage: initialConfig.outsideHoursMessage,
      autoHandoffEnabled: initialConfig.autoHandoffEnabled,
      maxUnansweredMessages: initialConfig.maxUnansweredMessages,
      handoffTriggers: initialConfig.handoffTriggers,
      handoffMessage: initialConfig.handoffMessage,
      quickReplies: initialConfig.quickReplies,
      whatsappTemplates: initialConfig.whatsappTemplates,
      forbiddenTopics: initialConfig.forbiddenTopics,
      maxDiscountPercentage: initialConfig.maxDiscountPercentage,
    },
  });

  useEffect(() => {
    if (onFormStateChange) {
      onFormStateChange(isDirty);
    }
  }, [isDirty, onFormStateChange]);

  const onSave = async (values: BotConfigFormValues) => {
    if (isReadOnly) return;

    try {
      await updateMutation.mutateAsync({
        input: {
          ...initialConfig,
          ...values,
        },
        currentVersion: initialConfig.version,
      });

      reset(values);
      setToastMessage({ title: 'Configuración de bot guardada con éxito', type: 'success' });
    } catch (err: any) {
      if (err instanceof BotConfigConflictError) {
        setConflictServerConfig(err.serverConfig);
      } else {
        setToastMessage({ title: err?.message || 'Error al guardar la configuración', type: 'error' });
      }
    }
  };

  const handleResolveConflictReload = () => {
    if (conflictServerConfig) {
      reset({
        botName: conflictServerConfig.botName,
        tone: conflictServerConfig.tone,
        language: conflictServerConfig.language,
        welcomeMessage: conflictServerConfig.welcomeMessage,
        shippingPolicy: conflictServerConfig.shippingPolicy,
        returnPolicy: conflictServerConfig.returnPolicy,
        outsideHoursMessage: conflictServerConfig.outsideHoursMessage,
        autoHandoffEnabled: conflictServerConfig.autoHandoffEnabled,
        maxUnansweredMessages: conflictServerConfig.maxUnansweredMessages,
        handoffTriggers: conflictServerConfig.handoffTriggers,
        handoffMessage: conflictServerConfig.handoffMessage,
        quickReplies: conflictServerConfig.quickReplies,
        whatsappTemplates: conflictServerConfig.whatsappTemplates,
        forbiddenTopics: conflictServerConfig.forbiddenTopics,
        maxDiscountPercentage: conflictServerConfig.maxDiscountPercentage,
      });
      setConflictServerConfig(null);
      setToastMessage({ title: 'Configuración actualizada a la versión más reciente del servidor', type: 'success' });
    }
  };

  const tabItems: TabItem[] = [
    {
      id: 'identity',
      label: '1. Identidad',
      content: (
        <IdentitySection
          register={register}
          errors={errors}
          watch={watch}
          readOnly={isReadOnly}
        />
      ),
    },
    {
      id: 'rules',
      label: '2. Reglas del Negocio',
      content: (
        <BusinessRulesSection
          register={register}
          errors={errors}
          watch={watch}
          control={control}
          readOnly={isReadOnly}
        />
      ),
    },
    {
      id: 'handoff',
      label: '3. Traspaso a Humano',
      content: (
        <HandoffSection
          register={register}
          errors={errors}
          watch={watch}
          control={control}
          readOnly={isReadOnly}
        />
      ),
    },
    {
      id: 'replies',
      label: '4. Respuestas y Plantillas',
      content: (
        <QuickRepliesSection
          register={register}
          errors={errors}
          control={control}
          readOnly={isReadOnly}
        />
      ),
    },
    {
      id: 'guardrails',
      label: '5. Guardrails',
      content: (
        <GuardrailsSection
          register={register}
          errors={errors}
          watch={watch}
          control={control}
          readOnly={isReadOnly}
        />
      ),
    },
  ];

  return (
    <form onSubmit={handleSubmit(onSave)} className="space-y-6">
      {isReadOnly && (
        <div className="p-3 bg-[var(--color-primary-light)] border border-[var(--color-primary)] rounded-xl flex items-center gap-2.5 text-xs text-blue-800">
          <UserCheck size={16} className="text-[var(--color-primary)] shrink-0" />
          <span>Modo Solo Lectura: Tu rol ({userRole}) no posee permisos de edición para modificar la configuración del bot.</span>
        </div>
      )}

      {toastMessage && (
        <Toast
          title={toastMessage.title}
          variant={toastMessage.type === 'success' ? 'success' : 'danger'}
          onClose={() => setToastMessage(null)}
        />
      )}

      <Card className="p-4 sm:p-6 space-y-6">
        <Tabs
          items={tabItems}
          activeTabId={activeTab}
          onChange={setActiveTab}
        />

        {!isReadOnly && (
          <div className="pt-4 border-t border-[var(--color-border)] flex items-center justify-between gap-4">
            <span className="text-xs text-[var(--color-text-subtle)]">
              {isDirty ? 'Tienes cambios pendientes por guardar' : 'Todos los cambios guardados'}
            </span>
            <Button
              type="submit"
              variant="primary"
              isLoading={updateMutation.isPending}
              disabled={!isDirty}
              className="gap-1.5 min-w-[140px]"
            >
              <Save size={16} />
              <span>Guardar Cambios</span>
            </Button>
          </div>
        )}
      </Card>

      <UnsavedChangesGuard
        isDirty={isDirty && !isReadOnly}
        onDiscard={() => reset()}
        onSave={handleSubmit(onSave)}
        isSaving={updateMutation.isPending}
      />

      {/* 409 Conflict Dialog */}
      <Dialog
        isOpen={!!conflictServerConfig}
        onClose={() => setConflictServerConfig(null)}
        title="Conflicto de Edición Concurrente (409)"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 text-[var(--color-warning-text)] bg-[var(--color-warning-bg)] p-3.5 rounded-xl border border-amber-200">
            <AlertTriangle size={24} className="text-[var(--color-warning-text)] shrink-0" />
            <p className="text-xs">
              La configuración del bot fue modificada por otro administrador mientras realizabas cambios.
            </p>
          </div>

          <p className="text-xs text-[var(--color-text-muted)]">
            Para garantizar la consistencia, te recomendamos cargar la versión más reciente del servidor.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConflictServerConfig(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleResolveConflictReload}
              className="gap-1.5"
            >
              <RefreshCw size={14} />
              <span>Recargar Versión Nueva</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </form>
  );
};
