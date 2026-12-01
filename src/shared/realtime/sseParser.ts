/* eslint-disable i18next/no-literal-string -- literales del protocolo SSE, no son textos de la interfaz */
/** Un evento `text/event-stream` ya completo. */
export interface SseFrame {
  event: string;
  data: string;
  id: string | null;
}

const LINE_BREAK = /\r\n|\n|\r(?!$)/;

/**
 * Lector incremental de `text/event-stream`: recibe trozos de texto tal como llegan y entrega cada evento completo.
 * Los comentarios (latidos) se descartan; un `\r` al final de un trozo espera al siguiente, porque puede ser `\r\n`.
 */
export const createSseParser = (onFrame: (frame: SseFrame) => void): ((chunk: string) => void) => {
  let buffer = '';
  let event = '';
  let id: string | null = null;
  let data: string[] = [];

  const readLine = (line: string): void => {
    if (line === '') {
      if (data.length > 0) onFrame({ event: event || 'message', data: data.join('\n'), id });
      event = '';
      data = [];
      return;
    }
    if (line.startsWith(':')) return;
    const separator = line.indexOf(':');
    const field = separator === -1 ? line : line.slice(0, separator);
    const value = separator === -1 ? '' : line.slice(separator + 1).replace(/^ /, '');
    if (field === 'event') event = value;
    else if (field === 'data') data.push(value);
    else if (field === 'id' && !value.includes('\0')) id = value;
  };

  return (chunk) => {
    const lines = (buffer + chunk).split(LINE_BREAK);
    buffer = lines.pop() ?? '';
    // `\r` pendiente: la línea ya está completa, pero se decide al ver el siguiente trozo.
    lines.forEach(readLine);
  };
};
