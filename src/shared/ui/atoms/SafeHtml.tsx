import React from 'react';

export interface SafeHtmlProps {
  html?: string;
  htmlToRender?: string;
  className?: string;
}

const ALLOWED_TAGS = new Set([
  'p', 'br', 'ul', 'li', 'strong', 'em', 'a', 'img', 'span', 'div'
]);

// Trusted Types policy definition
const win = typeof window !== 'undefined' ? (window as unknown as { trustedTypes?: { createPolicy: (name: string, rules: { createHTML: (s: string) => string }) => { createHTML: (s: string) => string } } }) : {};
let trustedPolicy: { createHTML: (s: string) => string } | null = null;
if (win.trustedTypes && win.trustedTypes.createPolicy) {
  try {
    trustedPolicy = win.trustedTypes.createPolicy('salepilot-safe-html', {
      createHTML: (string: string) => sanitizeHtml(string),
    });
  } catch {
    try {
      trustedPolicy = win.trustedTypes.createPolicy('salepilot-safe-html', {
        createHTML: (string: string) => sanitizeHtml(string),
      });
    } catch {
      trustedPolicy = { createHTML: (s: string) => sanitizeHtml(s) };
    }
  }
}

export function isValidProtocol(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith('javascript:') || trimmed.startsWith('data:') || trimmed.startsWith('vbscript:')) {
    return false;
  }
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  return /^https?:\/\/|^tel:|^mailto:/i.test(trimmed);
}

function sanitizeHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return '';
  return dirtyHtml
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/on\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/on\w+\s*=\s*'[^']*'/gi, '')
    .replace(/on\w+\s*=\s*[^\s>]+/gi, '')
    .replace(/<\/?([a-z][a-z0-9]*)\b([^>]*)>/gi, (match, tag, attrs) => {
      const lower = tag.toLowerCase();
      if (!ALLOWED_TAGS.has(lower)) {
        return '';
      }
      if (lower === 'a') {
        const hrefMatch = attrs.match(/href=["']([^"']*)["']/i);
        if (hrefMatch && hrefMatch[1]) {
          const href = hrefMatch[1];
          if (!isValidProtocol(href)) {
            return ''; // Strip entire unsafe link tag
          }
        }
        return `<a ${attrs} rel="noopener noreferrer" target="_blank">`;
      }
      if (lower === 'img') {
        const srcMatch = attrs.match(/src=["']([^"']*)["']/i);
        if (srcMatch && srcMatch[1]) {
          const src = srcMatch[1];
          if (!src.startsWith('data:') && !src.startsWith('https://') && !src.startsWith('http://')) {
            return '';
          }
        }
      }
      return match;
    });
}

/**
 * SafeHtml es el ÚNICO componente autorizado del proyecto para renderizar HTML
 * externo (ej: descripciones de productos de catálogo) mediante lista blanca y Trusted Types.
 */
export const SafeHtml: React.FC<SafeHtmlProps> = ({ html, htmlToRender: propHtmlToRender, className }) => {
  const rawInput = html ?? propHtmlToRender ?? '';
  const sanitized = sanitizeHtml(rawInput);
  const htmlToRender = trustedPolicy ? trustedPolicy.createHTML(sanitized) : sanitized;

  /* eslint-disable-next-line react/no-danger */
  return <div className={className} dangerouslySetInnerHTML={{ __html: htmlToRender as string }} />;
};
