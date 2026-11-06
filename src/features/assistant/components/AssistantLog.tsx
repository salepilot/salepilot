import React, { useRef } from 'react';
import type { Cart, Product } from '@/shared/commerce';
import type { ChatMessage } from '../hooks/useAssistantChat';
import { useScrollToEnd } from '../hooks/useAssistantChatController';
import type { AssistantProfile } from '../model/assistantProfile';
import { ErrorState } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { AssistantBlocks } from './AssistantBlocks';
import { AssistantWelcome } from './AssistantWelcome';

interface AssistantLogProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  error: unknown;
  retry: () => Promise<void>;
  product: Product | null;
  cart: Cart | null;
  profile: AssistantProfile;
  showWelcome: boolean;
  onSend: (text: string) => void;
  onStarter: (key: string, text: string) => void;
  /** En la hoja móvil el scroll lo maneja el contenedor del `Sheet`. */
  scrollable: boolean;
}

/**
 * Conversación visible: apertura, mensajes, escritura y error. Es el mismo bloque en el panel
 * de escritorio y en la hoja móvil; solo cambia quién scrollea.
 */
export const AssistantLog: React.FC<AssistantLogProps> = ({
  messages,
  isStreaming,
  error,
  retry,
  product,
  cart,
  profile,
  showWelcome,
  onSend,
  onStarter,
  scrollable,
}) => {
  const { t } = useTranslation();
  const endRef = useRef<HTMLDivElement>(null);
  useScrollToEnd(endRef, messages, isStreaming);

  return (
    <div
      role="log"
      aria-live="polite"
      aria-busy={isStreaming}
      aria-label={t('storefront.assistant.messagesLabel')}
      className={scrollable ? 'flex-1 min-h-0 overflow-y-auto scroll-thin p-4 space-y-4' : 'space-y-4'}
    >
      {showWelcome && (
        <AssistantWelcome
          product={product}
          cart={cart}
          profile={profile}
          disabled={isStreaming}
          onStarter={onStarter}
        />
      )}

      {messages.map((message) => (
        <div
          key={message.id}
          className={
            message.author === 'customer'
              ? 'ml-auto max-w-[85%] rounded-xl p-2.5 bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
              : 'mr-auto max-w-[95%]'
          }
        >
          <AssistantBlocks blocks={message.blocks} onQuickReply={onSend} disabled={isStreaming} />
        </div>
      ))}

      {isStreaming && (
        <p role="status" className="text-xs text-[var(--color-text-muted)]">
          {t('storefront.assistant.typing')}
        </p>
      )}

      {error !== null && error !== undefined && (
        <ErrorState
          title={t('storefront.assistant.errorTitle')}
          message={t('storefront.assistant.errorMessage')}
          error={error}
          onRetry={() => void retry()}
        />
      )}
      <div ref={endRef} />
    </div>
  );
};
