import { describe, expect, it } from 'vitest';
import { CP_ROLES, permissionsOf } from '@salepilot/auth-rbac';
import { CP_SECTIONS, isSectionAvailable, ROUTE_PERMISSIONS } from '@/app/router/routes.constants';
import { securityHeaders } from '../../security/headers';

describe('mapa ruta → permiso', () => {
  it('cada sección tiene una ruta y un permiso únicos', () => {
    expect(new Set(CP_SECTIONS.map((section) => section.path)).size).toBe(CP_SECTIONS.length);
    expect(Object.keys(ROUTE_PERMISSIONS)).toHaveLength(CP_SECTIONS.length);
  });

  it('solo SUPER_ADMIN ve Cuentas; DESIGN_ADMIN no ve Negocios ni Usuarios', () => {
    const visible = (role: (typeof CP_ROLES)[number]) =>
      CP_SECTIONS.filter((section) => permissionsOf({ role }).has(section.permission)).map((section) => section.id);
    expect(visible('SUPER_ADMIN')).toContain('accounts');
    for (const role of CP_ROLES.filter((r) => r !== 'SUPER_ADMIN')) expect(visible(role)).not.toContain('accounts');
    expect(visible('DESIGN_ADMIN')).toEqual(['uiLab', 'designAdmin']);
  });
});

describe('regla «Modo desarrollo»', () => {
  it('todas las secciones tienen pantalla (Design Admin y Laboratorio UI pasaron a «ready»); ninguna es de fase futura', () => {
    expect(CP_SECTIONS.filter((section) => section.phase === 'ready').map((section) => section.id)).toEqual([
      'dashboard',
      'tenants',
      'users',
      'flags',
      'plans',
      'sandbox',
      'uiLab',
      'designAdmin',
      'audit',
      'accounts',
    ]);
    expect(CP_SECTIONS.filter((section) => section.phase === 'future')).toEqual([]);
  });

  it('las secciones de fase futura solo están disponibles en desarrollo', () => {
    for (const section of CP_SECTIONS) {
      expect(isSectionAvailable(section, false)).toBe(section.phase === 'ready');
      expect(isSectionAvailable(section, true)).toBe(true);
    }
  });
});

describe('cabeceras de seguridad del host admin', () => {
  it('prohíben marcos, referrer e indexación en producción', () => {
    const headers = securityHeaders(true, ['sha256-abc']);
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(headers['Content-Security-Policy']).toContain("'sha256-abc'");
    expect(headers['Content-Security-Policy']).not.toContain('unsafe-inline');
    expect(headers['Referrer-Policy']).toBe('no-referrer');
    expect(headers['X-Robots-Tag']).toContain('noindex');
    expect(headers['X-Frame-Options']).toBe('DENY');
  });
});
