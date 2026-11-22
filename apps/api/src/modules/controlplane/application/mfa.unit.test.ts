import { describe, expect, it } from 'vitest';
import { AppError } from '../../../shared/errors.js';
import { generateRecoveryCodes, hashRecoveryCode, isTotpCode, normalizeRecoveryCode } from '../domain/recoveryCodes.js';
import type { AuditEntry, CpAccountRecord, CpRequestContext } from '../domain/types.js';
import type { CpAuthDeps } from './authUseCases.js';
import { isEnrollmentOpen, toAccountView } from './authUseCases.js';
import { resetAccountMfa } from './mfaUseCases.js';
import type { CpAccountStore } from './ports.js';

describe('códigos de recuperación (dominio)', () => {
  it('genera 10 códigos distintos con el formato XXXXX-XXXXX de Crockford base32', () => {
    const codes = generateRecoveryCodes(10);
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) {
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/);
    }
  });

  it('normaliza mayúsculas, guion, espacios y las equivalencias de Crockford; rechaza otras formas', () => {
    expect(normalizeRecoveryCode('7k3qd-m9x2p')).toBe('7K3QD-M9X2P');
    expect(normalizeRecoveryCode('7K3QDM9X2P')).toBe('7K3QD-M9X2P');
    expect(normalizeRecoveryCode(' 0b4zr t8wql ')).toBe('0B4ZR-T8WQ1');
    expect(normalizeRecoveryCode('OB4ZR-T8WQI')).toBe('0B4ZR-T8WQ1');
    expect(normalizeRecoveryCode('7K3QD-M9X2')).toBeNull();
    expect(normalizeRecoveryCode('7K3QD-M9X2U')).toBeNull();
    expect(normalizeRecoveryCode('123456')).toBeNull();
  });

  it('el hash es SHA-256 del código canónico y distingue TOTP de recuperación', () => {
    expect(hashRecoveryCode('7K3QD-M9X2P')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashRecoveryCode('7K3QD-M9X2P')).not.toBe(hashRecoveryCode('7K3QD-M9X2Q'));
    expect(isTotpCode('123456')).toBe(true);
    expect(isTotpCode('7K3QD-M9X2P')).toBe(false);
  });
});

const NOW = new Date('2026-11-22T12:00:00.000Z');

const accountOf = (id: string, overrides: Partial<CpAccountRecord> = {}): CpAccountRecord => ({
  id,
  email: `${id}@cp.test`,
  fullName: 'Cuenta',
  role: 'SUPER_ADMIN',
  extraPermissions: [],
  scopes: [{ kind: 'global' }],
  passwordHash: 'hash',
  totpSecretEnc: 'enc',
  lastTotpStep: 0,
  mfaEnrollmentUntil: null,
  recoveryCodeHashes: ['h1', 'h2'],
  disabled: false,
  createdAt: NOW,
  ...overrides,
});

const unused = (): never => {
  throw new Error('No se usa en esta prueba.');
};

/** Dependencias en memoria: solo las cuentas, las sesiones y la auditoría que usa el reset. */
const fakeDeps = (accounts: CpAccountRecord[]) => {
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const revoked: string[] = [];
  const audit: AuditEntry[] = [];
  const store: CpAccountStore = {
    findByEmail: async () => null,
    findById: async (id) => byId.get(id) ?? null,
    list: async () => [...byId.values()],
    insert: async () => undefined,
    setRole: async () => null,
    countActiveSuperAdmins: async () => [...byId.values()].filter((a) => a.role === 'SUPER_ADMIN' && !a.disabled).length,
    consumeTotpStep: async () => true,
    countActiveSuperAdminsWithMfa: async () =>
      [...byId.values()].filter((a) => a.role === 'SUPER_ADMIN' && !a.disabled && a.totpSecretEnc !== null).length,
    activateTotp: async () => null,
    consumeRecoveryCode: async () => null,
    replaceRecoveryCodes: async () => false,
    resetMfa: async (id, until) => {
      const current = byId.get(id);
      if (!current) return null;
      const next = { ...current, totpSecretEnc: null, recoveryCodeHashes: [], mfaEnrollmentUntil: until };
      byId.set(id, next);
      return next;
    },
  };
  const deps: CpAuthDeps = {
    accounts: store,
    sessions: {
      insert: unused,
      findByTokenHash: unused,
      markUsed: unused,
      revokeFamily: unused,
      revokeAllForAccount: async (accountId) => {
        revoked.push(accountId);
      },
    },
    challenges: { insert: unused, registerAttempt: unused, consume: unused, setPendingSecret: unused },
    tokens: { issue: unused, verify: unused },
    hasher: { hash: unused, verify: unused, verifyAgainstDummy: unused },
    refreshTokens: { create: unused, hash: unused },
    mfaTokens: { create: unused, hash: unused },
    cipher: { encrypt: unused, decrypt: unused, needsRotation: unused },
    limiter: { hit: async () => ({ allowed: true }) },
    clock: { now: () => NOW },
    audit: {
      last: async () => audit[audit.length - 1] ?? null,
      insert: async (entry) => {
        audit.push(entry);
        return true;
      },
      list: async () => [],
    },
    policy: { refreshTtlHours: 8, mfaEnrollWindowHours: 24 },
  };
  return { deps, byId, revoked, audit };
};

const actorOf = (account: CpAccountRecord): CpRequestContext => ({
  account,
  principal: { accountId: account.id, role: account.role, extraPermissions: [], scopes: account.scopes },
});

const origin = { ip: '10.0.0.1', userAgent: 'vitest' };

const rejection = async (promise: Promise<unknown>): Promise<{ status: number; code: string }> => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AppError) return { status: error.statusCode, code: error.code };
    throw error;
  }
  throw new Error('Se esperaba un rechazo.');
};

describe('reset de MFA (caso de uso)', () => {
  it('quita TOTP y códigos, abre la ventana de 24 h, cierra sesiones y audita con el motivo', async () => {
    const root = accountOf('cpa_root');
    const target = accountOf('cpa_ops', { role: 'OPS_ADMIN' });
    const { deps, byId, revoked, audit } = fakeDeps([root, target]);
    const view = await resetAccountMfa(deps, actorOf(root), target.id, 'Perdió el teléfono del segundo factor.', origin);
    expect(view).toMatchObject({ mfaEnabled: false, mfaEnrollmentOpen: true, recoveryCodesRemaining: 0 });
    expect(byId.get(target.id)?.mfaEnrollmentUntil?.toISOString()).toBe('2026-11-23T12:00:00.000Z');
    expect(revoked).toEqual([target.id]);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: 'account.mfa_reset', reason: 'Perdió el teléfono del segundo factor.' });
    expect(JSON.stringify(audit[0])).not.toMatch(/enc|h1|h2/);
  });

  it('rechaza la propia cuenta, un rol que no es SUPER_ADMIN y una cuenta inexistente', async () => {
    const root = accountOf('cpa_root');
    const other = accountOf('cpa_other');
    const ops = accountOf('cpa_ops', { role: 'OPS_ADMIN' });
    const { deps, audit } = fakeDeps([root, other, ops]);
    expect(await rejection(resetAccountMfa(deps, actorOf(root), root.id, 'Motivo suficiente.', origin))).toMatchObject({ status: 403 });
    expect(await rejection(resetAccountMfa(deps, actorOf(ops), other.id, 'Motivo suficiente.', origin))).toMatchObject({ status: 403 });
    expect(await rejection(resetAccountMfa(deps, actorOf(root), 'cpa_nadie', 'Motivo suficiente.', origin))).toMatchObject({ status: 404 });
    expect(audit).toHaveLength(0);
  });

  it('no deja el Control Plane sin un SUPER_ADMIN activo con segundo factor (409 last_super_admin)', async () => {
    // El actor perdió su TOTP (reset previo) pero conserva un token: el único SUPER_ADMIN con MFA es el objetivo.
    const actor = accountOf('cpa_actor', { totpSecretEnc: null });
    const target = accountOf('cpa_target');
    const { deps, revoked } = fakeDeps([actor, target]);
    expect(await rejection(resetAccountMfa(deps, actorOf(actor), target.id, 'Motivo suficiente.', origin))).toEqual({
      status: 409,
      code: 'last_super_admin',
    });
    expect(revoked).toEqual([]);
  });

  it('la ventana se evalúa con el reloj del servidor', () => {
    const open = accountOf('cpa_x', { totpSecretEnc: null, mfaEnrollmentUntil: new Date(NOW.getTime() + 1_000) });
    expect(isEnrollmentOpen(open, NOW)).toBe(true);
    expect(isEnrollmentOpen(open, new Date(NOW.getTime() + 2_000))).toBe(false);
    expect(isEnrollmentOpen({ ...open, disabled: true }, NOW)).toBe(false);
    expect(toAccountView(open, NOW)).toMatchObject({ mfaEnabled: false, mfaEnrollmentOpen: true, recoveryCodesRemaining: 2 });
  });
});
