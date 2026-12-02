import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { notFound, notSandboxTenant, subscriptionManagedByGateway } from '../../../shared/errors.js';
import type { SandboxState } from '../domain/sandbox.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { requireScope } from './guard.js';
import type { CpSandboxDeps } from './sandboxUseCases.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';

export type CpSandboxTenantView = JsonResponse<'cpSandboxTenantLabel', 200>;

interface TenantInfo {
  id: string;
  name: string;
  sandbox: boolean;
}

const viewOf = async (deps: CpSandboxDeps, tenant: TenantInfo): Promise<CpSandboxTenantView> => ({
  tenantId: tenant.id,
  name: tenant.name,
  sandbox: tenant.sandbox,
  state: await deps.sandboxSubscriptions.stateOf(tenant.id),
});

const requireSandboxTenant = async (deps: CpSandboxDeps, tenantId: string): Promise<TenantInfo> => {
  const tenant = await deps.sandboxTenants.get(tenantId);
  if (tenant === null) {
    throw notFound();
  }
  if (!tenant.sandbox) {
    throw notSandboxTenant();
  }
  return tenant;
};

const actorOf = (actor: CpRequestContext): { accountId: string; role: typeof actor.account.role } => ({ accountId: actor.account.id, role: actor.account.role });

export const listSandboxTenants = async (deps: CpSandboxDeps): Promise<CpSandboxTenantView[]> =>
  Promise.all((await deps.sandboxTenants.list()).map((tenant) => viewOf(deps, { ...tenant, sandbox: true })));

/**
 * Etiqueta o libera un negocio de pruebas (`sandbox:manage`, solo SUPER_ADMIN, con motivo). Un negocio que paga con la pasarela
 * no se etiqueta: forzar su estado cambiaría un cobro real. Etiquetar solo habilita estados forzados, restablecimiento y
 * escenarios; no cambia nada del negocio.
 */
export const labelSandboxTenant = async (
  deps: CpSandboxDeps,
  actor: CpRequestContext,
  tenantId: string,
  input: { sandbox: boolean; reason: string },
  origin: RequestOrigin,
): Promise<CpSandboxTenantView> => {
  requireScope(actor, 'sandbox:manage', { kind: 'global' });
  const reason = cleanReason(input.reason);
  const tenant = await deps.sandboxTenants.get(tenantId);
  if (tenant === null) {
    throw notFound();
  }
  if (input.sandbox && (await deps.sandboxSubscriptions.isGatewayManaged(tenantId))) {
    throw subscriptionManagedByGateway();
  }
  await deps.sandboxTenants.setLabel(tenantId, input.sandbox);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: input.sandbox ? 'sandbox.tenant_label' : 'sandbox.tenant_unlabel',
    resource: { type: 'tenant', id: tenantId, tenantId },
    origin,
    impersonationId: null,
    reason,
    summary: input.sandbox ? 'Negocio etiquetado como de pruebas.' : 'Negocio liberado de la etiqueta de pruebas.',
  });
  return viewOf(deps, { ...tenant, sandbox: input.sandbox });
};

/** Fuerza el estado de la suscripción de un negocio de pruebas (`sandbox:use`). Solo en un negocio etiquetado. */
export const forceSandboxState = async (
  deps: CpSandboxDeps,
  actor: CpRequestContext,
  tenantId: string,
  input: { state: SandboxState; reason: string },
  origin: RequestOrigin,
): Promise<CpSandboxTenantView> => {
  requireScope(actor, 'sandbox:use', { kind: 'global' });
  const reason = cleanReason(input.reason);
  const tenant = await requireSandboxTenant(deps, tenantId);
  await deps.sandboxSubscriptions.setState(tenantId, input.state);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'sandbox.tenant_state',
    resource: { type: 'tenant', id: tenantId, tenantId },
    origin,
    impersonationId: null,
    reason,
    summary: `Estado de la suscripción de pruebas forzado a ${input.state}.`,
  });
  return viewOf(deps, tenant);
};

/** Vuelve un negocio de pruebas a una prueba nueva, sin cupos extra (`sandbox:use`). */
export const resetSandboxTenant = async (deps: CpSandboxDeps, actor: CpRequestContext, tenantId: string, rawReason: string, origin: RequestOrigin): Promise<CpSandboxTenantView> => {
  requireScope(actor, 'sandbox:use', { kind: 'global' });
  const reason = cleanReason(rawReason);
  const tenant = await requireSandboxTenant(deps, tenantId);
  await deps.sandboxSubscriptions.reset(tenantId);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'sandbox.tenant_reset',
    resource: { type: 'tenant', id: tenantId, tenantId },
    origin,
    impersonationId: null,
    reason,
    summary: 'Negocio de pruebas restablecido a una prueba nueva, sin cupos extra.',
  });
  return viewOf(deps, tenant);
};
