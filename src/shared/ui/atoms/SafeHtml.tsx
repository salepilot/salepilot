import React from 'react';

interface SafeHtmlProps {
  html: string;
  className?: string;
}

const ALLOWED_TAGS = new Set([
  'p', 'b', 'i', 'em', 'strong', 'a', 'ul', 'ol', 'li', 'br',
  'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'code', 'pre'
]);

function sanitizeHtml(dirtyHtml: string): string {
  // Strip script, style, iframe, object, embed and inline event handlers
  return dirtyHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/on\w+='[^']*'/gi, '')
    .replace(/javascript:[^"']*/gi, '')
    .replace(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi, (match, tag) => {
      const lower = tag.toLowerCase();
      if (ALLOWED_TAGS.has(lower)) {
        return match;
      }
      return '';
    });
}

/**
 * SafeHtml es el ÚNICO componente autorizado del proyecto para renderizar HTML
 * externo (ej: descripciones de productos de catálogo) mediante lista blanca de etiquetas.
 */
export const SafeHtml: React.FC<SafeHtmlProps> = ({ html, className }) => {
  const sanitized = sanitizeHtml(html);
  return <div className={className} dangerouslySetInnerHTML={{ __html: sanitized }} />;
};
