import { useMemo } from 'react';
import { useBotConfig } from '@/features/bot';
import { ConversationDetail } from '@/features/conversations';

/**
 * Conector de la ficha de conversación: lee la configuración del bot (las respuestas rápidas) y se las pasa a la
 * conversación. Las features no se importan entre sí, así que esta composición vive en la capa de aplicación.
 * Si la configuración no carga o la persona no tiene permiso, la conversación funciona igual, sin respuestas rápidas.
 */
export const ConversationDetailRoute = () => {
  const { data } = useBotConfig();
  const quickReplies = useMemo(
    () => data?.quickReplies.map((reply) => reply.text).filter((text) => text.trim()),
    [data],
  );
  return <ConversationDetail {...(quickReplies && quickReplies.length > 0 ? { quickReplies } : {})} />;
};
