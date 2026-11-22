import { createHash } from 'node:crypto';

/** `sha256-…` (base64) de cada script en línea del HTML: es lo que la CSP de producción admite en `script-src` sin `unsafe-inline`. */
export const inlineScriptHashes = (html: string): string[] =>
  Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g)).map(
    (match) => `sha256-${createHash('sha256').update(match[1] ?? '').digest('base64')}`,
  );

/** Contenido de la CSP del `<meta>` del HTML compilado (o `null` si no hay). */
export const metaCspOf = (html: string): string | null => /<meta http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)?.[1] ?? null;
