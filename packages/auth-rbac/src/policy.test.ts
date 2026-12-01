import { describe, expect, it } from 'vitest';
import {
  AUDITED_PERMISSIONS,
  CP_PERMISSIONS,
  CP_ROLES,
  IMPERSONATION_LIMITS,
  NON_GRANTABLE_PERMISSIONS,
  ROLE_PERMISSIONS,
  authorize,
  canAssignTenantRole,
  cpAccessClaimsSchema,
  impersonationReasonSchema,
  permissionsOf,
  type CpPrincipal,
} from './index';

const as = (role: CpPrincipal['role'], rest: Partial<CpPrincipal> = {}): CpPrincipal => ({ accountId: 'cp_1', role, ...rest });

describe('matriz de permisos', () => {
  it('SUPER_ADMIN tiene todos los permisos', () => {
    expect([...permissionsOf(as('SUPER_ADMIN'))].sort()).toEqual([...CP_PERMISSIONS].sort());
  });

  it('solo SUPER_ADMIN tiene los permisos no concedibles', () => {
    for (const role of CP_ROLES.filter((r) => r !== 'SUPER_ADMIN')) {
      for (const permission of NON_GRANTABLE_PERMISSIONS) {
        expect(ROLE_PERMISSIONS[role]).not.toContain(permission);
      }
    }
  });

  it('QA y DEVELOPER no publican, ni tocan tenants, facturación ni auditoría', () => {
    for (const role of ['UI_QA_ADMIN', 'DEVELOPER'] as const) {
      for (const permission of ['design:publish', 'tenant:read', 'tenant:suspend', 'billing:read', 'audit:read', 'user:read'] as const) {
        expect(authorize(as(role), permission).allowed).toBe(false);
      }
      expect(authorize(as(role), 'design:edit_draft').allowed).toBe(true);
      expect(authorize(as(role), 'sandbox:use').allowed).toBe(true);
    }
  });

  it('soporte consulta y suplanta, pero no suspende, no modifica flags ni diseño', () => {
    for (const role of ['OPS_ADMIN', 'SUPPORT_ADMIN'] as const) {
      expect(authorize(as(role), 'audit:read').allowed).toBe(true);
      expect(authorize(as(role), 'impersonation:start').allowed).toBe(true);
      expect(authorize(as(role), 'tenant:suspend').allowed).toBe(false);
      expect(authorize(as(role), 'flags:write').allowed).toBe(false);
      expect(authorize(as(role), 'design:publish').allowed).toBe(false);
    }
  });

  it('DESIGN_ADMIN publica solo con el permiso extra', () => {
    expect(authorize(as('DESIGN_ADMIN'), 'design:publish').allowed).toBe(false);
    expect(authorize(as('DESIGN_ADMIN', { extraPermissions: ['design:publish'] }), 'design:publish').allowed).toBe(true);
  });

  it('un permiso extra no concedible se ignora', () => {
    const principal = as('DESIGN_ADMIN', { extraPermissions: ['flags:write', 'cprole:manage'] });
    expect(authorize(principal, 'flags:write').allowed).toBe(false);
    expect(authorize(principal, 'cprole:manage').allowed).toBe(false);
  });

  it('toda acción auditada pertenece al catálogo', () => {
    for (const permission of AUDITED_PERMISSIONS) {
      expect(CP_PERMISSIONS).toContain(permission);
    }
  });
});

describe('alcance (ABAC)', () => {
  const scoped = as('OPS_ADMIN', { scopes: [{ kind: 'tenant', tenantId: 'ten_1' }] });

  it('permite el tenant concedido y niega otros y el global', () => {
    expect(authorize(scoped, 'tenant:read', { kind: 'tenant', tenantId: 'ten_1' }).allowed).toBe(true);
    expect(authorize(scoped, 'tenant:read', { kind: 'tenant', tenantId: 'ten_2' })).toEqual({ allowed: false, reason: 'scope_denied' });
    expect(authorize(scoped, 'tenant:read')).toEqual({ allowed: false, reason: 'scope_denied' });
  });

  it('el permiso falta antes que el alcance', () => {
    expect(authorize(scoped, 'flags:write', { kind: 'tenant', tenantId: 'ten_1' })).toEqual({
      allowed: false,
      reason: 'permission_denied',
    });
  });
});

describe('asignar roles de tenant', () => {
  const target = { kind: 'tenant', tenantId: 'ten_1' } as const;

  it('soporte asigna agent o viewer, pero no admin ni owner', () => {
    expect(canAssignTenantRole(as('OPS_ADMIN'), 'agent', target).allowed).toBe(true);
    expect(canAssignTenantRole(as('OPS_ADMIN'), 'viewer', target).allowed).toBe(true);
    expect(canAssignTenantRole(as('OPS_ADMIN'), 'admin', target).allowed).toBe(false);
    expect(canAssignTenantRole(as('OPS_ADMIN'), 'owner', target).allowed).toBe(false);
  });

  it('SUPER_ADMIN asigna cualquiera', () => {
    expect(canAssignTenantRole(as('SUPER_ADMIN'), 'owner', target).allowed).toBe(true);
  });
});

describe('esquemas', () => {
  it('el motivo de suplantación exige longitud mínima', () => {
    expect(impersonationReasonSchema.safeParse('corto').success).toBe(false);
    expect(impersonationReasonSchema.safeParse('Ticket 4521: el cliente no ve sus pedidos').success).toBe(true);
    expect(IMPERSONATION_LIMITS.defaultMode).toBe('read_only');
  });

  it('el token del Control Plane exige audiencia cp y MFA', () => {
    const ok = { sub: 'cp_1', aud: 'cp', role: 'SUPER_ADMIN', mfa: true, exp: 1 };
    expect(cpAccessClaimsSchema.safeParse(ok).success).toBe(true);
    expect(cpAccessClaimsSchema.safeParse({ ...ok, aud: 'panel' }).success).toBe(false);
    expect(cpAccessClaimsSchema.safeParse({ ...ok, mfa: false }).success).toBe(false);
    expect(cpAccessClaimsSchema.safeParse({ ...ok, role: 'TENANT_ADMIN' }).success).toBe(false);
  });
});
