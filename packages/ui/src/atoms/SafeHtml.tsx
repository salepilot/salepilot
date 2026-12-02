import React from 'react';

/** Nombres de atributos y de la política de tipos de confianza (no son texto visible). */
const ATTR = { rel: 'rel', target: 'target', src: 'src' } as const;
const LINK_REL = 'noopener noreferrer';
const LINK_TARGET = '_blank';
const POLICY_NAME = 'salepilot-safe-html';

interface SafeHtmlProps {
  html: string;
  className?: string;
}

/** Etiquetas permitidas. Las demás se quitan y su texto se conserva. */
const ALLOWED_TAGS = new Set(['p', 'br', 'ul', 'ol', 'li', 'strong', 'em', 'a', 'img', 'span', 'div']);

/** Etiquetas que se eliminan con todo su contenido. */
const DROP_WITH_CONTENT = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'form', 'textarea', 'select',
]);

/** Atributos permitidos por etiqueta. Cualquier otro (style, on*, class, id…) se descarta. */
const ALLOWED_ATTRS: Record<string, readonly string[]> = {
  a: ['href', 'title'],
  img: ['src', 'alt', 'width', 'height'],
};

// Caracteres de control y espacios que los navegadores ignoran dentro de un esquema ("java\tscript:").
// eslint-disable-next-line no-control-regex
const IGNORED_CHARS = /[\u0000- \u007f-\u009f]/g;

export function isValidProtocol(url: string): boolean {
  if (!url) return false;
  const normalized = url.replace(IGNORED_CHARS, '').toLowerCase();
  if (normalized === '') return false;
  if (normalized.startsWith('//')) return false;
  if (normalized.startsWith('#') || normalized.startsWith('/')) return true;
  return /^(https?:|tel:|mailto:)/.test(normalized);
}

function isSafeImageSource(src: string): boolean {
  const normalized = src.replace(IGNORED_CHARS, '').toLowerCase();
  return normalized.startsWith('https://') || normalized.startsWith('http://');
}

function copyAllowedAttributes(source: Element, target: Element, tag: string): boolean {
  for (const name of ALLOWED_ATTRS[tag] ?? []) {
    const value = source.getAttribute(name);
    if (value === null) continue;
    if (name === 'href' && !isValidProtocol(value)) return false;
    if (name === 'src' && !isSafeImageSource(value)) return false;
    if ((name === 'width' || name === 'height') && !/^\d{1,4}$/.test(value)) continue;
    target.setAttribute(name, value);
  }
  return true;
}

function sanitizeChildren(source: Node, target: Node, doc: Document): void {
  source.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      target.appendChild(doc.createTextNode(child.textContent ?? ''));
      return;
    }
    if (!(child instanceof Element)) return;

    const tag = child.tagName.toLowerCase();
    if (DROP_WITH_CONTENT.has(tag)) return;

    if (!ALLOWED_TAGS.has(tag)) {
      sanitizeChildren(child, target, doc);
      return;
    }

    const clean = doc.createElement(tag);
    const isSafe = copyAllowedAttributes(child, clean, tag);
    if (!isSafe) {
      // Enlace o imagen con URL insegura: se conserva solo el texto interior.
      sanitizeChildren(child, target, doc);
      return;
    }
    if (tag === 'a') {
      clean.setAttribute(ATTR.rel, LINK_REL);
      clean.setAttribute(ATTR.target, LINK_TARGET);
    }
    if (tag === 'img' && !clean.hasAttribute(ATTR.src)) return;
    if (tag !== 'img' && tag !== 'br') sanitizeChildren(child, clean, doc);
    target.appendChild(clean);
  });
}

export function sanitizeHtml(dirtyHtml: string): string {
  if (!dirtyHtml || typeof DOMParser === 'undefined') return '';
  const parsed = new DOMParser().parseFromString(dirtyHtml, 'text/html');
  const output = parsed.createElement('div');
  sanitizeChildren(parsed.body, output, parsed);
  return output.innerHTML;
}

interface HtmlPolicy {
  createHTML: (input: string) => string;
}

interface TrustedTypesFactory {
  createPolicy: (name: string, rules: HtmlPolicy) => { createHTML: (input: string) => unknown };
}

function isTrustedTypesFactory(value: unknown): value is TrustedTypesFactory {
  return typeof value === 'object' && value !== null && 'createPolicy' in value && typeof value.createPolicy === 'function';
}

// Política de Trusted Types exigida por la CSP (`trusted-types SafeHtml salepilot-safe-html`).
function createPolicy(): HtmlPolicy {
  const fallback: HtmlPolicy = { createHTML: sanitizeHtml };
  if (typeof window === 'undefined' || !('trustedTypes' in window)) return fallback;
  const factory: unknown = window.trustedTypes;
  if (!isTrustedTypesFactory(factory)) return fallback;
  try {
    const created = factory.createPolicy(POLICY_NAME, { createHTML: sanitizeHtml });
    return { createHTML: (input) => String(created.createHTML(input)) };
  } catch {
    return fallback;
  }
}

const policy = createPolicy();

/**
 * SafeHtml es el ÚNICO componente autorizado del proyecto para renderizar HTML
 * externo (ej: descripciones de productos de catálogo). Reconstruye el árbol con lista
 * blanca de etiquetas y atributos; no depende de expresiones regulares.
 */
export const SafeHtml: React.FC<SafeHtmlProps> = ({ html, className }) => {
  const clean = policy.createHTML(html);
  return <div className={className} dangerouslySetInnerHTML={{ __html: clean }} />;
};
