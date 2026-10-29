/**
 * Búsqueda del catálogo mock. Imita lo que hace un buscador real: ignora tildes y mayúsculas, acepta
 * varias palabras, singular y plural, busca en nombre, categoría, etiquetas y descripción, ordena por
 * relevancia y tolera un error de tipeo cuando no hay coincidencia exacta.
 */
import type { ProductFixture } from './fixtures/products';

const AGE_TEXT: Record<string, string> = {
  '0-2': '0 a 2 años bebe bebes',
  '3-5': '3 a 5 años preescolar',
  '6-8': '6 a 8 años',
  '9+': '9 años o mas',
};

/** Palabras que no distinguen un producto de otro en una juguetería. */
const STOPWORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'un', 'una', 'para', 'con', 'y', 'o', 'en', 'por', 'juguete', 'juguetes']);

/** Equivalencias de uso común; cada palabra de la consulta se amplía con sus equivalentes. */
const SYNONYMS: Record<string, string[]> = {
  carro: ['auto', 'coche', 'vehiculo', 'camion', 'tractor', 'pista'],
  coche: ['carro', 'auto', 'vehiculo'],
  auto: ['carro', 'coche', 'vehiculo'],
  nino: ['3'],
  regalo: ['regalos'],
};

export const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/<[^>]*>/g, ' ')
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim();

const words = (value: string): string[] => normalize(value).split(' ').filter(Boolean);

/** Formas posibles de una palabra de la consulta: tal cual, sin «s» y sin «es» (peluches → peluche, peluch). */
const forms = (token: string): string[] => {
  const result = new Set([token]);
  if (token.length > 3 && token.endsWith('s')) result.add(token.slice(0, -1));
  if (token.length > 4 && token.endsWith('es')) result.add(token.slice(0, -2));
  return [...result];
};

const editDistance = (a: string, b: string): number => {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current.push(Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, (previous[j - 1] ?? 0) + cost));
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
};

interface Indexed {
  product: ProductFixture;
  name: string[];
  other: string[];
}

const indexProduct = (product: ProductFixture, collectionNames: string[]): Indexed => {
  const age = product.tags.find((tag) => tag.startsWith('edad:'))?.slice(5) ?? '';
  return {
    product,
    name: words(product.name),
    other: [
      ...words(product.category),
      ...words(product.tags.join(' ')),
      ...words(AGE_TEXT[age] ?? ''),
      ...words(collectionNames.join(' ')),
      ...words(product.description),
    ],
  };
};

/** Puntaje de una palabra de la consulta contra las palabras del producto; 0 = no coincide. */
const scoreToken = (token: string, entry: Indexed, fuzzy: boolean): number => {
  const candidates = forms(token).flatMap((form) => [form, ...(SYNONYMS[form] ?? []).flatMap(forms)]);
  const isNumber = /^\d+$/.test(token);
  const matches = (word: string, candidate: string): boolean => {
    if (/^\d+\+?$/.test(candidate)) return word === candidate;
    if (word.startsWith(candidate)) return true;
    return fuzzy && !isNumber && candidate.length >= 5 && Math.abs(word.length - candidate.length) <= 1 && editDistance(word, candidate) <= (candidate.length >= 8 ? 2 : 1);
  };
  if (entry.name.some((word) => candidates.some((candidate) => matches(word, candidate)))) return 3;
  if (entry.other.some((word) => candidates.some((candidate) => matches(word, candidate)))) return 1;
  return 0;
};

export interface SearchOutcome {
  items: ProductFixture[];
  /** true cuando solo hubo resultados tolerando un error de tipeo. */
  usedFuzzy: boolean;
}

export const searchProducts = (products: ProductFixture[], query: string, collectionNames: Record<string, string> = {}): SearchOutcome => {
  const all = words(query);
  const meaningful = all.filter((token) => !STOPWORDS.has(token));
  const tokens = meaningful.length > 0 ? meaningful : all;
  if (tokens.length === 0) return { items: products, usedFuzzy: false };

  const index = products.map((product) => indexProduct(product, product.collectionIds.map((id) => collectionNames[id] ?? '')));
  const run = (fuzzy: boolean): ProductFixture[] =>
    index
      .map((entry, position) => {
        const scores = tokens.map((token) => scoreToken(token, entry, fuzzy));
        return { entry, position, total: scores.every((score) => score > 0) ? scores.reduce((a, b) => a + b, 0) : 0 };
      })
      .filter((row) => row.total > 0)
      .sort((a, b) => b.total - a.total || a.position - b.position)
      .map((row) => row.entry.product);

  const exact = run(false);
  if (exact.length > 0) return { items: exact, usedFuzzy: false };
  return { items: run(true), usedFuzzy: true };
};

/** Categorías cuyo nombre empieza por alguna palabra de la consulta (con formas singular y plural). */
export const matchCategories = <T extends { name: string }>(categories: T[], query: string): T[] => {
  const tokens = words(query).filter((token) => !STOPWORDS.has(token));
  if (tokens.length === 0) return [];
  return categories.filter((category) => {
    const categoryWords = words(category.name);
    return tokens.every((token) => forms(token).some((form) => categoryWords.some((word) => word.startsWith(form))));
  });
};
