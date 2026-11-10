import React from 'react';
import type { AssistantChatController } from '../hooks/useAssistantChatController';
import { useAssistantChatController } from '../hooks/useAssistantChatController';
import { EMPTY_ASSISTANT_PROFILE, type AssistantProfile } from '../model/assistantProfile';
import { AssistantComposer } from './AssistantComposer';
import { AssistantLog } from './AssistantLog';

interface AssistantChatProps {
  /** Producto o carrito que la persona está viendo; se envía como contexto. */
  context?: { productId?: string | null; cartId?: string | null };
}

interface AssistantChatViewProps {
  chat: AssistantChatController;
  profile: AssistantProfile;
}

/** Contenido del panel de escritorio: conversación con scroll propio y acciones fijas al pie. */
export const AssistantChatView: React.FC<AssistantChatViewProps> = ({ chat, profile }) => {
  return (
    <div className="flex flex-col h-full min-h-0">
      <AssistantLog
        messages={chat.messages}
        isStreaming={chat.isStreaming}
        error={chat.error}
        retry={chat.retry}
        product={chat.product}
        cart={chat.cart}
        profile={profile}
        showWelcome={chat.showWelcome}
        onSend={chat.sendQuickReply}
        onStarter={chat.sendStarter}
        scrollable
      />
      <AssistantComposer
        input={chat.input}
        onInputChange={(value) => chat.setInput(value)}
        onSubmit={chat.submit}
        onHandoff={chat.requestHandoff}
        isStreaming={chat.isStreaming}
        handoffRequested={chat.handoffRequested}
        inputRef={chat.inputRef}
        chatStyle={profile.chatStyle}
      />
    </div>
  );
};

/** Variante autónoma para pruebas y usos aislados; el conector comparte un solo controlador. */
export const AssistantChat: React.FC<AssistantChatProps> = ({ context }) => {
  const chat = useAssistantChatController(context);
  return <AssistantChatView chat={chat} profile={EMPTY_ASSISTANT_PROFILE} />;
};
