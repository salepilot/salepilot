import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, openAssistantEvents, openAssistantStream, type AssistantBlock } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { useAssistantHandoff } from '../api/useAssistant';

export interface ChatMessage {
  id: string;
  author: 'customer' | 'assistant';
  blocks: AssistantBlock[];
}

/** Solo se guarda el id opaco de la conversación, con caducidad (nunca mensajes). */
const CONVERSATION_KEY = 'assistant-conversation';
const CONVERSATION_TTL_MS = 2 * 60 * 60 * 1000;

const readConversationId = (): string | null => {
  try {
    const raw = sessionStorage.getItem(CONVERSATION_KEY);
    if (!raw) return null;
    const separator = raw.lastIndexOf('|');
    const expires = Number(raw.slice(separator + 1));
    if (separator < 1 || !Number.isFinite(expires) || expires < Date.now()) {
      sessionStorage.removeItem(CONVERSATION_KEY);
      return null;
    }
    return raw.slice(0, separator);
  } catch {
    return null;
  }
};

const storeConversationId = (id: string): void => {
  try {
    sessionStorage.setItem(CONVERSATION_KEY, `${id}|${Date.now() + CONVERSATION_TTL_MS}`);
  } catch {
    // Sin almacenamiento: la conversación solo vive en memoria.
  }
};

/**
 * Identificador vigente de la conversación del asesor. Lo usan los enlaces a la ficha para que la reserva
 * conserve el origen y el aviso llegue al chat del panel.
 */
export const readAssistantConversationId = (): string | null => readConversationId();

/** Espera antes de reabrir el flujo en vivo si el servidor lo cerró (tope de 15 minutos) o se cortó la red. */
const LIVE_RECONNECT_MS = 5_000;
/** Textos ya mostrados por la petición: el flujo en vivo repite las respuestas del bot y no deben duplicarse. */
const DELIVERED_MEMORY = 20;

let messageCounter = 0;
const nextId = (): string => `msg-${(messageCounter += 1)}`;

export const useAssistantChat = (context?: { productId?: string | null; cartId?: string | null }) => {
  const { t } = useTranslation();
  const handoff = useAssistantHandoff();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<unknown>(null);
  /** Sesión del flujo en vivo. El token vive solo en memoria: al recargar se recupera con el siguiente mensaje. */
  const [live, setLive] = useState<{ conversationId: string; token: string } | null>(null);
  const conversationRef = useRef<string | null>(null);
  const requestInFlightRef = useRef(false);
  const deliveredRef = useRef<string[]>([]);
  const heldLiveRef = useRef<AssistantBlock[]>([]);
  const liveMessageRef = useRef<string | null>(null);
  const skippingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const contextRef = useRef(context);
  const lastCustomerTextRef = useRef<string | null>(null);

  useEffect(() => {
    contextRef.current = context;
  }, [context]);

  useEffect(() => {
    conversationRef.current = readConversationId();
    return () => abortRef.current?.abort();
  }, []);

  const rememberDelivered = useCallback((block: AssistantBlock) => {
    if (block.type !== 'AssistantTextBlock') return;
    deliveredRef.current = [...deliveredRef.current, block.text].slice(-DELIVERED_MEMORY);
  }, []);

  /**
   * Un bloque del flujo en vivo. Lo que ya llegó en la respuesta de la petición (el bot responde en ambos) se descarta
   * junto con sus bloques de apoyo; lo demás es una respuesta del equipo y se muestra como un mensaje nuevo.
   */
  const acceptLiveBlock = useCallback((block: AssistantBlock) => {
    if (block.type === 'AssistantTextBlock') {
      const seen = deliveredRef.current.indexOf(block.text);
      if (seen >= 0) {
        deliveredRef.current = deliveredRef.current.filter((_, index) => index !== seen);
        skippingRef.current = true;
        return;
      }
      skippingRef.current = false;
      const id = nextId();
      liveMessageRef.current = id;
      setMessages((current) => [...current, { id, author: 'assistant', blocks: [block] }]);
      return;
    }
    if (skippingRef.current) return;
    const target = liveMessageRef.current;
    if (target === null) {
      const id = nextId();
      liveMessageRef.current = id;
      setMessages((current) => [...current, { id, author: 'assistant', blocks: [block] }]);
      return;
    }
    setMessages((current) => current.map((message) => (message.id === target ? { ...message, blocks: [...message.blocks, block] } : message)));
  }, []);

  /** Respuestas del equipo: se escucha mientras haya una conversación con token y se reabre si el flujo se cierra. */
  useEffect(() => {
    if (!live) return undefined;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const listen = async (): Promise<void> => {
      try {
        const blocks = await openAssistantEvents({ conversationId: live.conversationId, conversationToken: live.token, signal: controller.signal });
        for await (const block of blocks) {
          if (requestInFlightRef.current) heldLiveRef.current.push(block);
          else acceptLiveBlock(block);
        }
      } catch (caught: unknown) {
        // Un token que ya no vale (404) no se reintenta: el siguiente mensaje entrega uno nuevo.
        if (controller.signal.aborted || (caught instanceof ApiError && caught.status === 404)) return;
      }
      if (!controller.signal.aborted) timer = setTimeout(() => void listen(), LIVE_RECONNECT_MS);
    };
    void listen();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [live, acceptLiveBlock]);

  const run = useCallback(async (text: string, appendCustomerMessage: boolean) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    setError(null);
    if (appendCustomerMessage) {
      setMessages((current) => [
        ...current,
        { id: nextId(), author: 'customer', blocks: [{ type: 'AssistantTextBlock', text: trimmed }] },
      ]);
    }
    setIsStreaming(true);
    requestInFlightRef.current = true;

    const controller = new AbortController();
    abortRef.current = controller;
    const replyId = nextId();

    try {
      const request = {
        conversationId: conversationRef.current,
        text: trimmed,
        signal: controller.signal,
        ...(contextRef.current ? { context: contextRef.current } : {}),
      };
      const handle = await openAssistantStream(request);
      if (handle.conversationId) {
        conversationRef.current = handle.conversationId;
        storeConversationId(handle.conversationId);
        if (handle.conversationToken) {
          const { conversationId: nextConversation, conversationToken: nextToken } = handle;
          setLive((current) => (current?.conversationId === nextConversation && current.token === nextToken ? current : { conversationId: nextConversation, token: nextToken }));
        }
      }

      setMessages((current) => [...current, { id: replyId, author: 'assistant', blocks: [] }]);
      for await (const block of handle.blocks) {
        rememberDelivered(block);
        setMessages((current) =>
          current.map((message) =>
            message.id === replyId ? { ...message, blocks: [...message.blocks, block] } : message,
          ),
        );
      }
      // Una respuesta sin bloques no deja una burbuja vacía.
      setMessages((current) =>
        current.filter((message) => message.id !== replyId || message.blocks.length > 0),
      );
    } catch (caught: unknown) {
      if (!controller.signal.aborted) {
        setError(caught);
        // No dejar una burbuja del asesor vacía si el fallo ocurrió antes del primer bloque.
        setMessages((current) =>
          current.filter((message) => message.id !== replyId || message.blocks.length > 0),
        );
      }
    } finally {
      requestInFlightRef.current = false;
      // Lo que el flujo en vivo trajo mientras la petición estaba abierta se revisa ya con las respuestas conocidas.
      const held = heldLiveRef.current;
      heldLiveRef.current = [];
      for (const block of held) acceptLiveBlock(block);
      setIsStreaming(false);
    }
  }, [acceptLiveBlock, rememberDelivered]);

  const send = useCallback(
    async (text: string) => {
      lastCustomerTextRef.current = text.trim();
      await run(text, true);
    },
    [run],
  );

  /** Reintenta la última pregunta sin duplicar el mensaje de la persona. */
  const retry = useCallback(async () => {
    const lastText = lastCustomerTextRef.current;
    if (!lastText) return;
    await run(lastText, false);
  }, [run]);

  /**
   * Pide una persona del equipo con `POST /store/assistant/handoff`. Sin conversación todavía, el motivo abre una
   * (el primer mensaje la crea) y enseguida se pide el traspaso. El aviso no promete disponibilidad: el servidor decide.
   */
  const requestHandoff = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setError(null);
      const existing = conversationRef.current;
      if (!existing) await send(trimmed);
      const conversationId = conversationRef.current;
      if (!conversationId) return;
      if (existing) {
        setMessages((current) => [...current, { id: nextId(), author: 'customer', blocks: [{ type: 'AssistantTextBlock', text: trimmed }] }]);
      }
      try {
        await handoff.mutateAsync({ conversationId, ...(existing ? { message: trimmed } : {}) });
        // Si la respuesta del servidor ya trajo el aviso, no se repite.
        setMessages((current) =>
          current.some((message) => message.blocks.some((block) => block.type === 'AssistantHandoffNoticeBlock'))
            ? current
            : [...current, { id: nextId(), author: 'assistant', blocks: [{ type: 'AssistantHandoffNoticeBlock', reason: t('storefront.assistant.handoffNotice') }] }],
        );
      } catch (caught: unknown) {
        setError(caught);
      }
    },
    [handoff, send, t],
  );

  return { messages, isStreaming: isStreaming || handoff.isPending, error, send, retry, requestHandoff, conversationId: conversationRef };
};
