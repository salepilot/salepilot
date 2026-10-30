import React, { useEffect, useRef, useState } from 'react';
import { Button, ErrorState, Icon, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useAssistantChat } from '../hooks/useAssistantChat';
import { AssistantBlocks } from './AssistantBlocks';

interface AssistantChatProps {
  /** Producto o carrito que la persona está viendo; se envía como contexto. */
  context?: { productId?: string | null; cartId?: string | null };
}

export const AssistantChat: React.FC<AssistantChatProps> = ({ context }) => {
  const { t } = useTranslation();
  const { messages, isStreaming, error, send } = useAssistantChat(context);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages, isStreaming]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!input.trim() || isStreaming) return;
    void send(input);
    setInput('');
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div
        role="log"
        aria-live="polite"
        aria-label={t('storefront.assistant.messagesLabel')}
        className="flex-1 overflow-y-auto scroll-thin p-4 space-y-4"
      >
        {messages.length === 0 && (
          <p className="text-center text-sm text-[var(--color-text-muted)]">{t('storefront.assistant.welcome')}</p>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={
              message.author === 'customer'
                ? 'ml-auto max-w-[85%] rounded-xl p-2.5 bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                : 'mr-auto max-w-[95%] rounded-xl p-2.5 bg-[var(--color-surface)] border border-[var(--color-border)]'
            }
          >
            <AssistantBlocks blocks={message.blocks} onQuickReply={(text) => void send(text)} disabled={isStreaming} />
          </div>
        ))}

        {isStreaming && (
          <p role="status" className="text-xs text-[var(--color-text-muted)]">
            {t('storefront.assistant.typing')}
          </p>
        )}

        {error !== null && error !== undefined && (
          <ErrorState title={t('storefront.assistant.errorTitle')} message={t('storefront.assistant.errorMessage')} error={error} />
        )}
        <div ref={endRef} />
      </div>

      <div className="px-4 pt-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={isStreaming}
          onClick={() => void send(t('storefront.assistant.handoffRequest'))}
        >
          <Icon name="UserRound" size={14} />
          {t('storefront.assistant.talkToHuman')}
        </Button>
      </div>

      <form onSubmit={submit} className="p-4 pt-1 border-t border-[var(--color-border)] flex gap-2">
        <Input
          aria-label={t('storefront.assistant.inputLabel')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('storefront.assistant.inputPlaceholder')}
          autoComplete="off"
        />
        <Button type="submit" disabled={isStreaming || !input.trim()}>
          {t('storefront.assistant.send')}
        </Button>
      </form>
    </div>
  );
};
