/** Constantes del protocolo SSE del asistente (nombres de cabeceras y códigos). No es texto visible. */
export const ASSISTANT_STREAM = {
  method: 'POST',
  path: '/store/assistant/messages',
  contentType: 'application/json',
  accept: 'text/event-stream',
  requestedWith: 'salepilot',
  defaultErrorCode: 'assistant_error',
  conversationHeader: 'x-conversation-id',
  requestIdHeader: 'x-request-id',
  tokenHeader: 'x-conversation-token',
  replyIdsHeader: 'x-reply-ids',
  eventsPath: '/store/assistant/conversations',
  lastEventHeader: 'Last-Event-ID',
} as const;
