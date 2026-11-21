import { useCallback, useEffect, useRef, useState } from 'react';
import { openAssistantStream, type AssistantBlock } from '@/shared/api';

export interface ChatMessage {
  id: string;
  author: 'customer' | 'assistant';
  blocks: AssistantBlock[];
}

/** Solo se guarda el id opaco de la conversación, con caducidad (nunca mensajes). */
const CONVERSATION_KEY = 'salepilot.assistant-conversation';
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

let messageCounter = 0;
const nextId = (): string => `msg-${(messageCounter += 1)}`;

export const useAssistantChat = (context?: { productId?: string | null; cartId?: string | null }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const conversationRef = useRef<string | null>(null);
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
      }

      setMessages((current) => [...current, { id: replyId, author: 'assistant', blocks: [] }]);
      for await (const block of handle.blocks) {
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
      setIsStreaming(false);
    }
  }, []);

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

  return { messages, isStreaming, error, send, retry, conversationId: conversationRef };
};
