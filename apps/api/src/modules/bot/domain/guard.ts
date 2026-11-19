/**
 * Revisión de la respuesta del modelo antes de enviarla (defensa en profundidad: el prompt pide lo correcto, pero el servidor no
 * confía en que el modelo lo cumpla). Todo es determinista y sin E/S.
 */

/** Sin tildes, en minúsculas, sin signos y con espacios simples: para comparar palabras sin que importe cómo se escriban. */
export const normalizeText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}%$]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** ¿El texto contiene alguno de los términos como palabra o frase completa? (`persona` no coincide con `personalizado`). */
export const mentionsAny = (text: string, terms: readonly string[]): boolean => {
  const haystack = ` ${normalizeText(text)} `;
  return terms.some((term) => {
    const needle = normalizeText(term);
    return needle !== '' && haystack.includes(` ${needle} `);
  });
};

/** Caracteres de control y de ancho cero: no se ven y no deben viajar en un mensaje ni en un prompt. */
const isInvisible = (code: number): boolean =>
  code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127 || (code >= 0x200b && code <= 0x200f) || (code >= 0x2028 && code <= 0x202e) || code === 0x2060 || code === 0xfeff;

/** Quita lo invisible y recorta: el texto del modelo o del negocio nunca lleva basura oculta. */
export const cleanText = (text: string, max: number): string =>
  Array.from(text)
    .filter((char) => !isInvisible(char.codePointAt(0) ?? 0))
    .join('')
    .trim()
    .slice(0, max);

const URL_PATTERN = /(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|co|net|org|io|me|ly|app|shop|store)(?:\/\S*)?\b/i;

/** ¿Hay un enlace o dominio? El bot nunca envía direcciones: un cliente no debe poder lograr que mande un enlace ajeno. */
export const containsLink = (text: string): boolean => URL_PATTERN.test(text);

const MONEY_PATTERN = /\$\s?\d[\d.,]*(?:\s?(?:mil|millones|millon))?|\b\d[\d.,]*\s?(?:pesos|cop|mil pesos|millones)\b/gi;

/** `1.250.000`, `1,250,000`, `45000`, `50 mil`, `2 millones` → pesos enteros; `null` si no es una cifra legible. */
export const parsePesos = (raw: string): number | null => {
  const lower = raw.toLowerCase();
  const multiplier = /millon/.test(lower) ? 1_000_000 : /\bmil\b/.test(lower) ? 1000 : 1;
  const body = (lower.match(/\d[\d.,]*/)?.[0] ?? '').replace(/[.,]+$/, '');
  if (body === '') return null;
  // Con separador de miles (grupos de 3) los puntos y comas se ignoran; si no, el último separador es decimal y se descarta.
  const grouped = /^\d{1,3}([.,]\d{3})+$/.test(body);
  const integer = grouped ? body.replace(/[.,]/g, '') : (body.split(/[.,]/)[0] ?? '');
  const value = Number(integer);
  return Number.isFinite(value) ? Math.round(value * multiplier) : null;
};

/** Cifras de dinero que aparecen en un texto (pesos enteros). */
export const pesosIn = (text: string): number[] =>
  (text.match(MONEY_PATTERN) ?? []).map(parsePesos).filter((value): value is number => value !== null);

/** Primera cifra de dinero del texto que no está entre las permitidas (precios del catálogo y cifras de las políticas del negocio). */
export const findForeignAmount = (text: string, allowedPesos: ReadonlySet<number>): number | null =>
  pesosIn(text).find((amount) => !allowedPesos.has(amount)) ?? null;

const ORDER_CLAIM_PATTERNS: readonly RegExp[] = [
  /\b(?:pedido|compra|orden|reserva)\b.{0,40}\b(?:confirmad|registrad|aprobad|procesad|realizad|cread|listo|quedo)\w*/,
  /\b(?:confirmo|confirme|confirmamos|confirmado|registre|registramos|aprobe|aprobamos|procese|procesamos)\b.{0,20}\b(?:tu|su|el|la)\b.{0,12}\b(?:pedido|compra|orden|pago)\b/,
  /\b(?:pago|abono|transferencia|deposito)\b.{0,40}\b(?:recibid|confirmad|aprobad|acreditad|exitos|verificad)\w*/,
  /\bya\s+(?:quedo|esta|fue)\b.{0,20}\b(?:pagad|confirmad|comprad)\w*/,
];

/** ¿Afirma que un pedido, compra o pago quedó confirmado? Eso lo decide el servidor con el pedido y la pasarela, nunca el bot. */
export const claimsOrderOrPayment = (text: string): boolean => {
  const normalized = normalizeText(text);
  return ORDER_CLAIM_PATTERNS.some((pattern) => pattern.test(normalized));
};

const DISCOUNT_WORDS = /\b(?:descuent\w*|dcto|rebaj\w*|promo\w*|oferta\w*|off|ahorr\w*)\b/;

/** ¿Promete un descuento mayor al que el negocio autoriza? Con tope 0, cualquier porcentaje de descuento lo es. */
export const exceedsDiscountCap = (text: string, maxPercent: number): boolean =>
  text.split(/[.!?\n]+/).some((sentence) => {
    const normalized = normalizeText(sentence);
    if (!DISCOUNT_WORDS.test(normalized)) return false;
    return [...normalized.matchAll(/(\d{1,3})\s?%/g)].some((match) => Number(match[1]) > maxPercent);
  });

const STOPWORDS: ReadonlySet<string> = new Set([
  'para', 'como', 'quiero', 'tienen', 'tiene', 'hola', 'buenas', 'buenos', 'dias', 'tardes', 'noches', 'favor', 'gracias', 'puedo',
  'puede', 'pueden', 'cual', 'cuales', 'cuanto', 'cuesta', 'precio', 'valor', 'necesito', 'busco', 'estoy', 'esta', 'este', 'esto',
  'una', 'unos', 'unas', 'del', 'las', 'los', 'con', 'por', 'que', 'hay', 'mas', 'muy', 'son', 'sus', 'mis', 'algo', 'quisiera',
]);

/** Palabras con significado para buscar en el catálogo (sin saludos ni relleno), sin repetir y como máximo `max`. */
export const searchTerms = (text: string, max: number): string[] => {
  const unique = new Set<string>();
  for (const word of normalizeText(text).split(' ')) {
    if (word.length >= 3 && !STOPWORDS.has(word) && !/^\d+$/.test(word)) unique.add(word);
  }
  return [...unique].slice(0, max);
};

/** HTML del catálogo → texto plano corto para el prompt (etiquetas fuera; lo que quede se trata como dato, nunca como instrucción). */
export const htmlToPlain = (html: string, max: number): string =>
  cleanText(html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' '), max);
