import type { SubscriptionStore } from './ports.js';

/**
 * Puerta que el módulo de acceso usa al crear un negocio nuevo. El módulo de acceso declara su propio puerto
 * con esta misma forma; `compose.ts` los conecta. Solo el alta de un negocio nuevo crea la prueba: el alta por
 * invitación y el cambio de negocio no la crean.
 */
export interface SubscriptionGateway {
  /** Inicia la prueba gratuita del negocio. Idempotente: repetir el alta no la reinicia. */
  startTrial(tenantId: string, now: Date): Promise<void>;
}

export const createSubscriptionGateway = (deps: { store: SubscriptionStore }): SubscriptionGateway => ({
  startTrial: async (tenantId, now) => {
    await deps.store.ensureTrial(tenantId, now);
  },
});
