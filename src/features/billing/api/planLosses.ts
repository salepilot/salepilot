import { FEATURE_LABEL, LIMIT_LABEL } from './billing.constants';
import type { PlanViewModel } from './mappers';

export interface LimitLoss {
  metric: string;
  from: number;
  to: number;
}

export interface PlanLosses {
  /** Claves de funciones que el plan actual incluye y el destino no. */
  features: string[];
  /** Límites que el destino reduce frente al plan actual. */
  limits: LimitLoss[];
}

/**
 * Qué se pierde al pasar de `current` a `target`: se calcula comparando las capacidades que entrega el
 * contrato (`features` y `limits`), nunca el nombre del plan. Es información para decidir; el servidor valida el cambio.
 */
export const planLosses = (current: PlanViewModel | undefined, target: PlanViewModel): PlanLosses => {
  if (!current) return { features: [], limits: [] };
  const targetLimits: Record<string, number> = target.limits;
  const features = Object.keys(FEATURE_LABEL).filter((feature) => current.features[feature] === true && target.features[feature] !== true);
  const limits = Object.entries(current.limits).flatMap(([metric, from]) => {
    const to = targetLimits[metric];
    return LIMIT_LABEL[metric] && typeof to === 'number' && to < from ? [{ metric, from, to }] : [];
  });
  return { features, limits };
};
