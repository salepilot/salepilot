/**
 * Criterios comerciales de los banners (P14): el texto del negocio no escribe precios, descuentos ni urgencia.
 * El precio real y las rebajas los muestra siempre el catálogo; un banner con una cifra escrita a mano puede
 * quedar desactualizado y prometer algo que el sistema no sostiene.
 */
const PRICE_OR_DISCOUNT = /(\$\s?\d)|(\d\s?%)|(\b\d[\d.,]*\s?(cop|pesos|mil)\b)|(%\s?(de\s)?(dto|desc))/i;
const ARTIFICIAL_URGENCY = /(solo por hoy)|(últim[oa]s?\s+(unidades|horas|días|dias|cupos))|(se acaba)|(apres[uú]rate)|(no te lo pierdas)|(cuenta regresiva)|(oferta (rel[aá]mpago|limitada))/i;

export type BannerCopyIssue = 'price' | 'urgency';

/** Devuelve el primer criterio que incumple el texto, o `null` si es neutro. */
export const findBannerCopyIssue = (value: string | null | undefined): BannerCopyIssue | null => {
  if (!value) return null;
  if (PRICE_OR_DISCOUNT.test(value)) return 'price';
  if (ARTIFICIAL_URGENCY.test(value)) return 'urgency';
  return null;
};
