import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useFeature } from '@/shared/entitlements';
import { useBotConfig } from '../api/useBotConfig';
import { useSimulateBotReply } from '../api/useSimulateBotReply';
import { botKeys } from '../api/queryKeys';
import {
  AI_SIMULATOR_FEATURE,
  BOT_WORKSPACE_CONTEXT_ERROR,
  DEFAULT_LANGUAGE,
  DEFAULT_MAX_UNANSWERED,
  DEFAULT_TIMEZONE,
  DEFAULT_TONE,
} from '../api/bot.constants';
import type { BotConfigViewModel } from '../api/mappers';
import { toFormValues } from './formValues';
import { useSimulatorChat, type SimulatorChat } from './useSimulatorChat';
import type { BotConfigFormValues } from './validation';
import { areBotValuesEqual } from './botValues';

/** Valores neutros mientras llega la configuración: la prueba no se muestra hasta que el servidor responde. */
const EMPTY_BOT_VALUES: BotConfigFormValues = {
  botName: '',
  tone: DEFAULT_TONE,
  language: DEFAULT_LANGUAGE,
  welcomeMessage: '',
  shippingPolicy: '',
  returnPolicy: '',
  businessHours: { enabled: false, timezone: DEFAULT_TIMEZONE, schedule: [], exceptions: [] },
  outsideHoursMessage: '',
  autoHandoffEnabled: false,
  maxUnansweredMessages: DEFAULT_MAX_UNANSWERED,
  handoffTriggers: [],
  handoffMessage: '',
  handoffHours: { enabled: false, timezone: DEFAULT_TIMEZONE, schedule: [], exceptions: [], channels: [] },
  outsideHandoffMessage: '',
  callbackEnabled: false,
  quickReplies: [],
  whatsappTemplates: [],
  forbiddenTopics: [],
  maxDiscountPercentage: 0,
};

export interface BotWorkspaceContextValue {
  /** Configuración vigente del servidor (la que se usa al guardar y como base de comparación). */
  config: BotConfigViewModel | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
  /** Configuración guardada convertida al modelo del formulario. */
  savedValues: BotConfigFormValues | null;
  /** Borrador en memoria; `null` cuando no hay cambios sin guardar. */
  draft: BotConfigFormValues | null;
  /** Lo que se edita y se prueba: el borrador si existe, si no lo guardado. */
  values: BotConfigFormValues;
  /** Hay cambios reales respecto de lo guardado. */
  isDirty: boolean;
  setDraft: (values: BotConfigFormValues) => void;
  /** Guardado confirmado por el servidor: queda como nueva base y se limpia el borrador. */
  markSaved: (values: BotConfigFormValues, savedConfig: BotConfigViewModel) => void;
  /** Descarta el borrador y vuelve a lo guardado. */
  clearDraft: () => void;
  /** Conversación de prueba compartida entre la ficha y la pantalla de mensajes. */
  chat: SimulatorChat;
}

const BotWorkspaceContext = createContext<BotWorkspaceContextValue | null>(null);

/**
 * Estado en memoria del workspace del bot: configuración guardada, borrador y conversación de prueba.
 * El layout de rutas lo mantiene montado al pasar de la ficha a `/bots/config/probar`, así no se
 * pierde lo escrito ni el hilo probado. Nada se guarda en el navegador.
 */
export const BotWorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const { data: configData, isLoading, isError, error, refetch } = useBotConfig();
  const [draft, setDraftState] = useState<BotConfigFormValues | null>(null);

  const savedValues = useMemo(() => (configData ? toFormValues(configData) : null), [configData]);
  const values = draft ?? savedValues ?? EMPTY_BOT_VALUES;
  const isDirty = draft !== null && savedValues !== null && !areBotValuesEqual(draft, savedValues);

  // El plan lo decide el servidor; sin la función, la prueba solo responde por reglas.
  const aiFeature = useFeature(AI_SIMULATOR_FEATURE);
  const aiPort = useSimulateBotReply();
  const chat = useSimulatorChat(values, aiFeature.allowed ? aiPort : undefined);

  const setDraft = useCallback((next: BotConfigFormValues) => setDraftState(next), []);
  const clearDraft = useCallback(() => setDraftState(null), []);
  const markSaved = useCallback(
    (_values: BotConfigFormValues, savedConfig: BotConfigViewModel) => {
      // La respuesta del PUT es la versión autorizada: se deja en caché para comparar de inmediato.
      queryClient.setQueryData(botKeys.config(), savedConfig);
      setDraftState(null);
    },
    [queryClient],
  );

  const value = useMemo<BotWorkspaceContextValue>(
    () => ({
      config: configData ?? null,
      isLoading,
      isError,
      error,
      refetch: () => void refetch(),
      savedValues,
      draft,
      values,
      isDirty,
      setDraft,
      markSaved,
      clearDraft,
      chat,
    }),
    [configData, isLoading, isError, error, refetch, savedValues, draft, values, isDirty, setDraft, markSaved, clearDraft, chat],
  );

  return <BotWorkspaceContext.Provider value={value}>{children}</BotWorkspaceContext.Provider>;
};

/** Acceso al estado del workspace del bot; solo válido dentro de `BotWorkspaceProvider`. */
export const useBotWorkspace = (): BotWorkspaceContextValue => {
  const context = useContext(BotWorkspaceContext);
  if (!context) throw new Error(BOT_WORKSPACE_CONTEXT_ERROR);
  return context;
};
