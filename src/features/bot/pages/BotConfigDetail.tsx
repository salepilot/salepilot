import React, { useState } from 'react';
import { useBotConfig } from '../api/useBotConfig';
import { useSimulateBotReply } from '../api/useSimulateBotReply';
import { BOT_LIST_PATH, AI_SIMULATOR_FEATURE } from '../api/bot.constants';
import type { BotConfigViewModel } from '../api/mappers';
import { toFormValues } from '../model/formValues';
import { useSimulatorChat } from '../model/useSimulatorChat';
import type { BotConfigFormValues } from '../model/validation';
import type { BotFieldFocusRequest, BotFieldKey } from '../model/botFields.constants';
import { BotConfigForm } from '../components/BotConfigForm';
import { BotSimulator, type SimulatorChatSlots } from '../components/BotSimulator';
import { useSession } from '@/shared/session';
import { useFeature } from '@/shared/entitlements';
import { BackButton, Skeleton, ErrorState, Sheet, Button, Icon } from '@/shared/ui';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';

interface BotConfigDetailProps {
  /** Mensajes y composer del chat real (los aporta la capa de aplicación). */
  chatSlots: SimulatorChatSlots;
}

interface WorkspaceProps extends BotConfigDetailProps {
  config: BotConfigViewModel;
}

const BotConfigWorkspace: React.FC<WorkspaceProps> = ({ config, chatSlots }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const [isSimulatorOpenMobile, setIsSimulatorOpenMobile] = useState(false);
  const [draft, setDraft] = useState<BotConfigFormValues | null>(null);
  const [focusRequest, setFocusRequest] = useState<BotFieldFocusRequest | null>(null);

  // Sin cambios todavía, el chat usa la configuración guardada; al editar, usa el borrador al instante.
  const liveValues = draft ?? toFormValues(config);
  // El plan lo decide el servidor: sin la función, el chat solo responde por reglas.
  const aiFeature = useFeature(AI_SIMULATOR_FEATURE);
  const aiPort = useSimulateBotReply();
  // Desde un mensaje del chat se salta al campo que lo decide; en móvil se cierra la hoja para ver el formulario.
  const handleEditField = (field: BotFieldKey) => {
    setIsSimulatorOpenMobile(false);
    setFocusRequest((previous) => ({ field, nonce: (previous?.nonce ?? 0) + 1 }));
  };

  const chat = useSimulatorChat(liveValues, aiFeature.allowed ? aiPort : undefined);

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-24`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <BackButton fallback={BOT_LIST_PATH} label={t('bot.backToBots')} variant="ghost" size="sm" className="mb-1" />
          <h1 className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2.5 outline-none">
            <span>{t('bot.detailTitle')}</span>
          </h1>
          <p className="text-xs text-[var(--color-text-muted)]">{t('bot.detailSubtitle')}</p>
        </div>
      </div>

      {/* Móvil: acceso siempre visible al chat de prueba mientras se edita */}
      <div className="lg:hidden sticky top-0 z-10 -mx-4 px-4 py-2 bg-[var(--color-surface-subtle)] border-b border-[var(--color-border)]">
        <Button type="button" variant="primary" size="sm" onClick={() => setIsSimulatorOpenMobile(true)} className="w-full gap-2 min-h-11" aria-haspopup="dialog">
          <Icon name="Sparkles" size={16} />
          <span>{t('bot.openSimulator')}</span>
        </Button>
      </div>

      <div className={`${RESPONSIVE_GRID.split} items-start`}>
        <div className="lg:col-span-2">
          <BotConfigForm initialConfig={config} userRole={user?.role} onDraftChange={setDraft} focusRequest={focusRequest} />
        </div>

        {/* Escritorio: el chat queda al lado del formulario */}
        <div className="hidden lg:block sticky top-6">
          <BotSimulator config={liveValues} chat={chat} slots={chatSlots} onEditField={handleEditField} />
        </div>
      </div>

      {/* Móvil: el chat se abre en una hoja; la conversación vive en la página y no se pierde al cerrarla */}
      <Sheet isOpen={isSimulatorOpenMobile} onClose={() => setIsSimulatorOpenMobile(false)} title={t('bot.openSimulator')}>
        <div className="p-2">
          <BotSimulator config={liveValues} chat={chat} slots={chatSlots} onEditField={handleEditField} />
        </div>
      </Sheet>
    </div>
  );
};

export const BotConfigDetail: React.FC<BotConfigDetailProps> = ({ chatSlots }) => {
  const { t } = useTranslation();
  const { data: config, isLoading, isError, error, refetch } = useBotConfig();

  if (isLoading) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20 animate-pulse`} role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-64 rounded-xl" />
          <Skeleton className="h-8 w-28 rounded-xl" />
        </div>
        <Skeleton className="h-[500px] w-full rounded-2xl" />
      </div>
    );
  }

  if (isError || !config) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.detail} py-12`}>
        <ErrorState error={error} title={t('bot.loadError')} message={t('bot.loadErrorDesc')} onRetry={() => refetch()} />
      </div>
    );
  }

  return <BotConfigWorkspace config={config} chatSlots={chatSlots} />;
};
