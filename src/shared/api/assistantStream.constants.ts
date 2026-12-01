/** Constantes del protocolo SSE del asistente (nombres de cabeceras y códigos). No es texto visible. */
export const ASSISTANT_STREAM = {
  method: 'POST',
  path: '/store/assistant/messages',
  contentType: 'application/json',
  accept: 'text/event-stream',
  requestedWith: 'salepilot',
  defaultErrorCode: 'assistant_error',
  conversationHeader: 'x-conversation-id',
  /** Valor opaco que prueba la sesión de la conversación; se guarda solo en memoria (la cookie `httpOnly` va aparte). */
  conversationTokenHeader: 'x-conversation-token',
  eventsMethod: 'GET',
  eventsAccept: 'text/event-stream',
  eventsPath: (conversationId: string): string => `/store/assistant/conversations/${encodeURIComponent(conversationId)}/events`,
  requestIdHeader: 'x-request-id',
} as const;
