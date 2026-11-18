import sanitizeHtml from 'sanitize-html';
import type { HtmlSanitizer } from '../application/ports.js';

/**
 * Lista blanca igual a la de `SafeHtml` del front (`src/shared/ui/atoms/SafeHtml.tsx`): el servidor limpia al
 * guardar y el front vuelve a limpiar al pintar (defensa en dos capas). Las etiquetas fuera de la lista se
 * quitan y su texto se conserva; `script`, `style`, `iframe` y similares se quitan con todo su contenido.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'ul', 'ol', 'li', 'strong', 'em', 'a', 'img', 'span', 'div'],
  allowedAttributes: {
    // `rel` y `target` los fija la transformación de abajo; el valor que envíe el cliente se sobrescribe.
    a: ['href', 'title', 'rel', 'target'],
    img: ['src', 'alt', 'width', 'height'],
  },
  // Una imagen sin dirección absoluta http(s) no se puede mostrar desde la tienda: se quita (igual que `SafeHtml`).
  exclusiveFilter: (frame) => frame.tag === 'img' && !/^https?:\/\//i.test(frame.attribs['src'] ?? ''),
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard',
  nonTextTags: ['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'form', 'textarea', 'select'],
  transformTags: {
    // Un enlace externo nunca debe poder controlar la pestaña de origen.
    a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer', target: '_blank' }, true),
  },
};

export const createHtmlSanitizer = (): HtmlSanitizer => ({
  sanitize: (html) => sanitizeHtml(html, OPTIONS),
});
