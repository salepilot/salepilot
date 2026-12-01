import { useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import { useAssistantUi, useCart } from '@/shared/commerce';
import { analytics } from '@/shared/analytics';
import { ASSISTANT_ANALYTICS_SOURCE, STORE_EVENTS } from '@/shared/analytics/events.constants';
import { useAssistantChat, type ChatMessage } from './useAssistantChat';

/**
 * Estado y acciones de una conversación. Lo comparten el panel de escritorio y la hoja móvil
 * para que el comportamiento sea el mismo y solo cambie el contenedor visual.
 */
export const useAssistantChatController = (context?: { productId?: string | null; cartId?: string | null }) => {
  const { context: uiContext } = useAssistantUi();
  const { cart } = useCart();
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const product = uiContext.product;

  const requestContext = useMemo(
    () =>
      context ?? {
        productId: product?.id ?? null,
        cartId: cart?.id ?? null,
      },
    [context, product?.id, cart?.id],
  );

  const { messages, isStreaming, error, send, retry, requestHandoff: handoffChat } = useAssistantChat(requestContext);

  const sendAndFocus = (text: string) => {
    void send(text);
    inputRef.current?.focus();
  };

  /** Respuestas rápidas del servidor: se miden aparte del compositor. */
  const sendQuickReply = (text: string) => {
    analytics.track(STORE_EVENTS.assistantQuickReply, { source: ASSISTANT_ANALYTICS_SOURCE.assistant });
    sendAndFocus(text);
  };

  /** Sugerencias de apertura: el negocio puede ver cuál despierta más interés. */
  const sendStarter = (key: string, text: string) => {
    analytics.track(STORE_EVENTS.assistantStarterClick, { starter: key });
    sendAndFocus(text);
  };

  const requestHandoff = (text: string) => {
    analytics.track(STORE_EVENTS.assistantHandoffRequest, { source: ASSISTANT_ANALYTICS_SOURCE.assistant });
    void handoffChat(text);
    inputRef.current?.focus();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!input.trim() || isStreaming) return;
    sendAndFocus(input);
    setInput('');
  };

  const handoffRequested = messages.some((message) =>
    message.blocks.some((block) => block.type === 'AssistantHandoffNoticeBlock'),
  );
  const showWelcome = messages.length === 0 && !isStreaming && error === null;

  return {
    product,
    cart: cart ?? null,
    messages,
    isStreaming,
    error,
    input,
    setInput,
    inputRef,
    send,
    retry,
    sendAndFocus,
    sendQuickReply,
    sendStarter,
    requestHandoff,
    submit,
    handoffRequested,
    showWelcome,
  };
};

export type AssistantChatController = ReturnType<typeof useAssistantChatController>;

/** Desplaza el final de la conversación cuando llega un bloque nuevo. */
export const useScrollToEnd = (
  endRef: RefObject<HTMLDivElement | null>,
  messages: ChatMessage[],
  isStreaming: boolean,
): void => {
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [endRef, messages, isStreaming]);
};
