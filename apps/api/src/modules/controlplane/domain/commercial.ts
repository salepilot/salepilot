/**
 * Precios, promociones y avisos de la página de inicio. Todo valor marcado PROPUESTA es ajustable aquí; el servidor
 * (no el navegador) decide qué está vigente con su propio reloj.
 */
export const PAID_PLAN_IDS = ['plan_pro', 'plan_business'] as const;
export type PaidPlanId = (typeof PAID_PLAN_IDS)[number];

export const COMMERCIAL_POLICY = {
  /** Precio mensual de un plan de pago, COP sin decimales: evita un cero de más o de menos. */
  minPriceCop: 10_000,
  maxPriceCop: 10_000_000,
  /** Un precio no puede cambiar más de 5 veces hacia arriba ni quedar en menos de un quinto del vigente de una sola vez. */
  maxChangeFactor: 5,
  maxLaunchMonths: 12,
  maxAnnualDiscountPercent: 50,
  /** Promociones: duración máxima de una promoción y tope de descuento. */
  maxPromotionDays: 366,
  maxPromotionPercent: 90,
  /** Avisos: ajustes de texto. */
  bannerMessageMin: 3,
  bannerMessageMax: 160,
  bannerLinkLabelMax: 40,
  bannerLinkUrlMax: 300,
  /** Cuántos avisos o promociones se guardan en total (no se borra nada: se desactivan). */
  maxPromotions: 200,
  maxBanners: 200,
} as const;

export interface PaidPriceConfig {
  launchPriceCopMonth: number;
  regularPriceCopMonth: number;
}

export interface PricingConfig {
  plans: Readonly<Record<PaidPlanId, PaidPriceConfig>>;
  launchMonths: number;
  annualDiscountPercent: number;
}

export interface PricingRecord {
  config: PricingConfig;
  /** Para `If-Match`. 1 mientras nadie lo cambió (el valor por defecto). */
  version: number;
  updatedAt: Date | null;
}

export interface FieldProblem {
  field: string;
  error: string;
}

const isInt = (value: number): boolean => Number.isInteger(value);

/** Reglas de los precios; `current` es lo vigente, para frenar un cambio desproporcionado (error de dedo). */
export const pricingProblems = (next: PricingConfig, current: PricingConfig): FieldProblem[] => {
  const problems: FieldProblem[] = [];
  for (const planId of PAID_PLAN_IDS) {
    const price = next.plans[planId];
    const was = current.plans[planId];
    for (const key of ['launchPriceCopMonth', 'regularPriceCopMonth'] as const) {
      const field = `plans.${planId}.${key}`;
      const value = price[key];
      if (!isInt(value) || value < COMMERCIAL_POLICY.minPriceCop || value > COMMERCIAL_POLICY.maxPriceCop) {
        problems.push({ field, error: `Usa un valor entero en COP entre ${COMMERCIAL_POLICY.minPriceCop} y ${COMMERCIAL_POLICY.maxPriceCop}.` });
      } else if (value > was[key] * COMMERCIAL_POLICY.maxChangeFactor || value * COMMERCIAL_POLICY.maxChangeFactor < was[key]) {
        problems.push({ field, error: `El cambio es mayor a ${COMMERCIAL_POLICY.maxChangeFactor} veces el valor vigente (${was[key]}). Revisa los ceros.` });
      }
    }
    if (price.launchPriceCopMonth > price.regularPriceCopMonth) {
      problems.push({ field: `plans.${planId}.launchPriceCopMonth`, error: 'El precio de lanzamiento no puede superar al regular.' });
    }
  }
  if (!isInt(next.launchMonths) || next.launchMonths < 0 || next.launchMonths > COMMERCIAL_POLICY.maxLaunchMonths) {
    problems.push({ field: 'launchMonths', error: `Los meses de lanzamiento van de 0 a ${COMMERCIAL_POLICY.maxLaunchMonths}.` });
  }
  if (!isInt(next.annualDiscountPercent) || next.annualDiscountPercent < 0 || next.annualDiscountPercent > COMMERCIAL_POLICY.maxAnnualDiscountPercent) {
    problems.push({ field: 'annualDiscountPercent', error: `El descuento anual va de 0 a ${COMMERCIAL_POLICY.maxAnnualDiscountPercent} %.` });
  }
  return problems;
};

export type Lifecycle = 'scheduled' | 'running' | 'ended' | 'inactive';

/** Estado calculado con el reloj del servidor. Sin fin (`endsAt` nulo) nunca termina. */
export const lifecycleOf = (input: { active: boolean; startsAt: Date; endsAt: Date | null }, now: Date): Lifecycle => {
  if (!input.active) return 'inactive';
  if (now.getTime() < input.startsAt.getTime()) return 'scheduled';
  if (input.endsAt !== null && now.getTime() >= input.endsAt.getTime()) return 'ended';
  return 'running';
};

export interface PromotionRecord {
  id: string;
  name: string;
  percentOff: number;
  planIds: PaidPlanId[];
  startsAt: Date;
  endsAt: Date;
  active: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PromotionInput {
  name: string;
  percentOff: number;
  planIds: PaidPlanId[];
  startsAt: Date;
  endsAt: Date;
  active: boolean;
}


/** Texto plano: sin caracteres de control ni `<` `>` (nada se interpreta como HTML). */
export const isPlainText = (value: string): boolean =>
  Array.from(value).every((char) => {
    const code = char.codePointAt(0) ?? 0;
    return code > 0x1f && code !== 0x7f && char !== '<' && char !== '>';
  });

export const promotionProblems = (input: PromotionInput): FieldProblem[] => {
  const problems: FieldProblem[] = [];
  const name = input.name.trim();
  if (name.length < 3 || name.length > 80 || !isPlainText(name)) {
    problems.push({ field: 'name', error: 'El nombre tiene de 3 a 80 caracteres, sin símbolos < ni >.' });
  }
  if (!isInt(input.percentOff) || input.percentOff < 1 || input.percentOff > COMMERCIAL_POLICY.maxPromotionPercent) {
    problems.push({ field: 'percentOff', error: `El descuento va de 1 a ${COMMERCIAL_POLICY.maxPromotionPercent} %.` });
  }
  if (new Set(input.planIds).size !== input.planIds.length || input.planIds.length === 0) {
    problems.push({ field: 'planIds', error: 'Elige al menos un plan, sin repetir.' });
  }
  if (input.endsAt.getTime() <= input.startsAt.getTime()) {
    problems.push({ field: 'endsAt', error: 'La fecha final debe ser posterior a la inicial.' });
  } else if (input.endsAt.getTime() - input.startsAt.getTime() > COMMERCIAL_POLICY.maxPromotionDays * 86_400_000) {
    problems.push({ field: 'endsAt', error: `Una promoción dura como máximo ${COMMERCIAL_POLICY.maxPromotionDays} días.` });
  }
  return problems;
};

export type BannerPlacement = 'top_bar' | 'pricing';
export type BannerTone = 'info' | 'promo' | 'warning';

export interface BannerRecord {
  id: string;
  placement: BannerPlacement;
  message: string;
  linkLabel: string | null;
  linkUrl: string | null;
  tone: BannerTone;
  startsAt: Date;
  endsAt: Date | null;
  active: boolean;
  version: number;
  updatedAt: Date;
}

export interface BannerInput {
  placement: BannerPlacement;
  message: string;
  linkLabel: string | null;
  linkUrl: string | null;
  tone: BannerTone;
  startsAt: Date;
  endsAt: Date | null;
  active: boolean;
}

/** Un enlace seguro: `https://…` o una ruta interna que empieza con una sola `/`. Nunca `javascript:`, `data:` ni `//otro.sitio`. */
export const isSafeLink = (value: string): boolean => {
  if (value.startsWith('/')) return !value.startsWith('//') && !value.includes('\\') && isPlainText(value);
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.username === '' && url.password === '' && isPlainText(value);
  } catch {
    return false;
  }
};

export const bannerProblems = (input: BannerInput): FieldProblem[] => {
  const problems: FieldProblem[] = [];
  const message = input.message.trim();
  if (message.length < COMMERCIAL_POLICY.bannerMessageMin || message.length > COMMERCIAL_POLICY.bannerMessageMax || !isPlainText(message)) {
    problems.push({ field: 'message', error: `El mensaje tiene de ${COMMERCIAL_POLICY.bannerMessageMin} a ${COMMERCIAL_POLICY.bannerMessageMax} caracteres, en texto plano.` });
  }
  const label = input.linkLabel?.trim() ?? '';
  if (input.linkUrl !== null && !isSafeLink(input.linkUrl)) {
    problems.push({ field: 'linkUrl', error: 'Usa una dirección https:// o una ruta interna que empiece con /.' });
  }
  if (input.linkUrl !== null && (label.length === 0 || label.length > COMMERCIAL_POLICY.bannerLinkLabelMax || !isPlainText(label))) {
    problems.push({ field: 'linkLabel', error: `Con enlace, el texto del botón tiene de 1 a ${COMMERCIAL_POLICY.bannerLinkLabelMax} caracteres.` });
  }
  if (input.linkUrl === null && label.length > 0) {
    problems.push({ field: 'linkUrl', error: 'Un texto de botón necesita su enlace.' });
  }
  if (input.endsAt !== null && input.endsAt.getTime() <= input.startsAt.getTime()) {
    problems.push({ field: 'endsAt', error: 'La fecha final debe ser posterior a la inicial.' });
  }
  return problems;
};
