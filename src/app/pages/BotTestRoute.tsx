import { BotTestPage, type SimulatorChatSlots } from '@/features/bot';
import { Composer, MessageBubble } from '@/features/conversations';

const SIMULATOR_CONVERSATION_ID = 'bot-test';

/** La prueba del bot usa los mismos mensajes y composer del chat real; esa composición vive en la capa de aplicación. */
const chatSlots: SimulatorChatSlots = {
  renderMessage: (message) => (
    <MessageBubble
      message={{
        id: message.id,
        conversationId: SIMULATOR_CONVERSATION_ID,
        author: message.author,
        type: 'text',
        text: message.text,
        mediaUrl: null,
        status: null,
        createdAt: message.createdAt,
      }}
    />
  ),
  renderComposer: ({ onSend, disabled, quickReplies }) => <Composer onSend={onSend} disabled={disabled} quickReplies={quickReplies} />,
};

export const BotTestRoute = () => <BotTestPage chatSlots={chatSlots} />;
