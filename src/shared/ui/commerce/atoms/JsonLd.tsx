import React from 'react';

interface JsonLdProps {
  data: Record<string, unknown>;
}

const BACKSLASH = String.fromCharCode(92);
const LINE_SEPARATOR = String.fromCharCode(0x2028);
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029);

/** Evita que un valor con "</script>" o "<!--" cierre el bloque de datos. */
function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .split('<').join(`${BACKSLASH}u003c`)
    .split(LINE_SEPARATOR).join(`${BACKSLASH}u2028`)
    .split(PARAGRAPH_SEPARATOR).join(`${BACKSLASH}u2029`);
}

/**
 * Datos estructurados (JSON-LD) para SEO. Se renderiza como texto del bloque de datos:
 * no usa dangerouslySetInnerHTML.
 */
export const JsonLd: React.FC<JsonLdProps> = ({ data }) => {
  return <script type="application/ld+json">{serializeJsonLd(data)}</script>;
};
