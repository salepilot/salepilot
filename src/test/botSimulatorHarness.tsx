import React from 'react';
import { BotSimulator, type SimulatorChatSlots } from '@/features/bot/components/BotSimulator';
import { useSimulatorChat } from '@/features/bot/model/useSimulatorChat';
import type { BotConfigFormValues } from '@/features/bot/model/validation';
import type { AiReplyPort } from '@/features/bot/model/simulationRequest';
import { Composer, MessageBubble } from '@/features/conversations';

export const chatSlots: SimulatorChatSlots = {
  renderMessage: (message) => (
    <MessageBubble
      message={{ id: message.id, conversationId: 'bot-simulator', author: message.author, type: 'text', text: message.text, mediaUrl: null, sources: [], confidence: null, status: null, createdAt: message.createdAt }}
    />
  ),
  renderComposer: ({ onSend, disabled, quickReplies }) => <Composer onSend={onSend} disabled={disabled} quickReplies={quickReplies} />,
};

/** Simulador con su conversación, igual que lo monta la página del bot. */
export const SimulatorHarness: React.FC<{ config: BotConfigFormValues; ai?: AiReplyPort }> = ({ config, ai }) => {
  const chat = useSimulatorChat(config, ai);
  return <BotSimulator config={config} chat={chat} slots={chatSlots} />;
};
