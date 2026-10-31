import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { ApiError } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import type { BotConfigFormValues } from './validation';
import type { BotFieldKey } from './botFields.constants';
import { decideIntent, fieldForIntent, resolveReply, type BotIntent, type BotReplyTone, type ScenarioKind } from './simulatorEngine';
import { toSimulationDraft, type AiReplyPort, type SimulationReply } from './simulationRequest';
import { SIMULATOR_WELCOME_ID, SIMULATOR_TYPING_DELAY_MS, HTTP_PAYMENT_REQUIRED } from '../api/bot.constants';

const TONE_LABEL: Record<BotConfigFormValues['tone'], TranslationKey> = {
  formal: 'botForm.simulator.toneLabels.formal',
  cercano: 'botForm.simulator.toneLabels.cercano',
  neutro: 'botForm.simulator.toneLabels.neutro',
};

const MAX_HISTORY = 30;

interface Entry {
  id: string;
  createdAt: Date;
  /** Mensaje del cliente (texto fijo). */
  customerText?: string;
  /** Respuesta por reglas: se resuelve con la configuración vigente, así el chat se actualiza al editar. */
  intent?: BotIntent;
  /** Respuesta de la IA: texto fijo, ya generado por el servidor con el borrador de ese momento. */
  aiReply?: SimulationReply;
}

export interface SimulatorMessage {
  id: string;
  author: 'customer' | 'bot';
  text: string;
  tone: BotReplyTone;
  createdAt: Date;
  /** Datos reales de la tienda que usó la IA (productos, políticas). */
  sources: string[];
  /** Campo del formulario que controla este mensaje del bot; null en los del cliente. */
  field: BotFieldKey | null;
}

export interface SimulatorChat {
  messages: SimulatorMessage[];
  isTyping: boolean;
  outsideHours: boolean;
  setOutsideHours: (value: boolean) => void;
  /** El equipo humano no está disponible: el bot sigue vendiendo y avisa cuándo vuelve. */
  outsideHandoffHours: boolean;
  setOutsideHandoffHours: (value: boolean) => void;
  /** El servidor concede la función de IA en el plan; sin ella solo hay respuestas por reglas. */
  aiAvailable: boolean;
  useAi: boolean;
  setUseAi: (value: boolean) => void;
  /** Error de la última prueba con IA, con requestId; se limpia al volver a enviar. */
  error: string | null;
  /** `forced` simula un caso concreto (por ejemplo "pedir asesor") sin depender de que las palabras coincidan. */
  send: (text: string, forced?: ScenarioKind) => void;
  /** Vuelve a pedir la respuesta de la IA que falló, sin repetir el mensaje del cliente. */
  retry: () => void;
  reset: () => void;
}

/**
 * Conversación de prueba con el borrador del formulario. Por reglas, las respuestas guardan la intención y no
 * el texto (cambiar la configuración actualiza todo el chat). Con IA, el servidor responde con el borrador y el
 * catálogo real a través del puerto `ai`.
 */
export const useSimulatorChat = (config: BotConfigFormValues, ai?: AiReplyPort): SimulatorChat => {
  const { t } = useTranslation();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [outsideHours, setOutsideHours] = useState(false);
  const [outsideHandoffHours, setOutsideHandoffHours] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState(() => new Date());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const generationRef = useRef(0);
  const counterRef = useRef(0);
  const failedRef = useRef<{ text: string; botId: string } | null>(null);
  const latest = useRef({ config, outsideHours, outsideHandoffHours, useAi, ai });

  useEffect(() => {
    latest.current = { config, outsideHours, outsideHandoffHours, useAi, ai };
  }, [config, outsideHours, outsideHandoffHours, useAi, ai]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const toneLabel = t(TONE_LABEL[config.tone]);
  const messages = useMemo<SimulatorMessage[]>(() => {
    const welcome = resolveReply({ kind: 'welcome' }, config, t, toneLabel);
    const thread = entries.map<SimulatorMessage>((entry) => {
      if (entry.aiReply) {
        return {
          id: entry.id,
          author: 'bot',
          text: entry.aiReply.text,
          tone: entry.aiReply.handoff ? 'handoff' : 'normal',
          createdAt: entry.createdAt,
          sources: entry.aiReply.sources.map((source) => source.label),
          field: 'tone',
        };
      }
      if (entry.intent) {
        const reply = resolveReply(entry.intent, config, t, toneLabel);
        return { id: entry.id, author: 'bot', text: reply.text, tone: reply.tone, createdAt: entry.createdAt, sources: [], field: fieldForIntent(entry.intent, config) };
      }
      return { id: entry.id, author: 'customer', text: entry.customerText ?? '', tone: 'normal', createdAt: entry.createdAt, sources: [], field: null };
    });
    return [{ id: SIMULATOR_WELCOME_ID, author: 'bot', text: welcome.text, tone: welcome.tone, createdAt: startedAt, sources: [], field: 'welcomeMessage' }, ...thread];
  }, [entries, config, t, toneLabel, startedAt]);

  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const sendWithAi = useCallback(
    async (port: AiReplyPort, text: string, botId: string, generation: number, isRetry = false) => {
      const thread = isRetry ? messagesRef.current.slice(0, -1) : messagesRef.current;
      const history = thread.slice(-(MAX_HISTORY - 1)).map((message) => ({ author: message.author, text: message.text }));
      try {
        const reply = await port.reply({
          draft: toSimulationDraft(latest.current.config),
          messages: [...history, { author: 'customer', text }],
          outsideHours: latest.current.outsideHours,
          outsideHandoffHours: latest.current.outsideHandoffHours,
        });
        if (!isMountedRef.current || generation !== generationRef.current) return;
        failedRef.current = null;
        setEntries((previous) => [...previous, { id: botId, createdAt: new Date(), aiReply: reply }]);
      } catch (failure: unknown) {
        if (!isMountedRef.current || generation !== generationRef.current) return;
        failedRef.current = { text, botId };
        const notInPlan = failure instanceof ApiError && failure.status === HTTP_PAYMENT_REQUIRED;
        setError(withRequestId(t(notInPlan ? 'botForm.simulator.aiNotInPlan' : 'botForm.simulator.aiError'), failure, t('errors.requestId')));
      } finally {
        if (isMountedRef.current && generation === generationRef.current) setIsTyping(false);
      }
    },
    [t],
  );

  const send = useCallback(
    (text: string, forced?: ScenarioKind) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      counterRef.current += 1;
      const customerId = `usr_${counterRef.current}`;
      const botId = `bot_${counterRef.current}`;
      const generation = generationRef.current;
      setError(null);
      setEntries((previous) => [...previous, { id: customerId, createdAt: new Date(), customerText: trimmed }]);
      setIsTyping(true);

      const { useAi: aiOn, ai: port } = latest.current;
      if (aiOn && port) {
        void sendWithAi(port, trimmed, botId, generation);
        return;
      }

      timerRef.current = setTimeout(() => {
        setEntries((previous) => {
          const { config: current, outsideHours: outside, outsideHandoffHours: outsideHumanHours } = latest.current;
          const previousFallbacks = previous.filter((entry) => entry.intent?.kind === 'fallback').length;
          const forcedIntent: BotIntent | null = forced
            ? forced === 'handoff' && outsideHumanHours && current.handoffHours.enabled
              ? { kind: 'deferredHandoff' }
              : { kind: forced }
            : null;
          const intent: BotIntent = outside
            ? { kind: 'outsideHours' }
            : (forcedIntent ??
              decideIntent(trimmed, current, {
                outsideHours: outside,
                outsideHandoffHours: outsideHumanHours,
                previousFallbacks,
              }));
          return [...previous, { id: botId, createdAt: new Date(), intent }];
        });
        setIsTyping(false);
      }, SIMULATOR_TYPING_DELAY_MS);
    },
    [sendWithAi],
  );

  const retry = useCallback(() => {
    const failed = failedRef.current;
    const port = latest.current.ai;
    if (!failed || !port) return;
    failedRef.current = null;
    setError(null);
    setIsTyping(true);
    void sendWithAi(port, failed.text, failed.botId, generationRef.current, true);
  }, [sendWithAi]);

  const reset = useCallback(() => {
    failedRef.current = null;
    if (timerRef.current) clearTimeout(timerRef.current);
    generationRef.current += 1;
    setEntries([]);
    setIsTyping(false);
    setOutsideHours(false);
    setOutsideHandoffHours(false);
    setError(null);
    setStartedAt(new Date());
  }, []);

  const aiAvailable = Boolean(ai);
  return {
    messages,
    isTyping,
    outsideHours,
    setOutsideHours,
    outsideHandoffHours,
    setOutsideHandoffHours,
    aiAvailable,
    useAi: aiAvailable && useAi,
    setUseAi,
    error,
    send,
    retry,
    reset,
  };
};
