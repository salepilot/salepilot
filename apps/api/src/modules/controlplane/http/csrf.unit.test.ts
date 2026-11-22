import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import type { ControlGuardFactory } from '../../../http/contract/routeKit.js';
import { CP_CLIENT_HEADER, CP_CLIENT_HEADER_VALUE, withCsrfCheck } from './csrf.js';

/**
 * Lógica de la defensa anti-CSRF del Control Plane sin base de datos: una app Fastify mínima con el guard compuesto.
 * La prueba HTTP completa (con el banco de pruebas) está en csrf.test.ts.
 */
const guardSeen: string[] = [];

const build = (allowedOrigins: readonly string[]): FastifyInstance => {
  const guardFor: ControlGuardFactory = (permission) =>
    permission === 'public'
      ? null
      : async () => {
          guardSeen.push(permission);
        };
  const withCsrf = withCsrfCheck(guardFor, allowedOrigins);
  const app = Fastify();
  const route = (method: 'GET' | 'POST', url: string, permission: string): void => {
    app.route({ method, url, preHandler: withCsrf(permission) ?? undefined, handler: async () => ({ ok: true }) });
  };
  route('GET', '/cp/read', 'metrics:read');
  route('POST', '/cp/login', 'public');
  route('POST', '/cp/change', 'tenants:suspend');
  app.setErrorHandler((error, _request, reply) => {
    const status = typeof error === 'object' && error !== null && 'statusCode' in error && typeof error.statusCode === 'number' ? error.statusCode : 500;
    return reply.code(status).send({ code: status === 403 ? 'forbidden' : 'error' });
  });
  return app;
};

describe('anti-CSRF del Control Plane (sin base de datos)', () => {
  let app: FastifyInstance | null = null;
  afterEach(async () => {
    guardSeen.length = 0;
    await app?.close();
    app = null;
  });

  const header = { [CP_CLIENT_HEADER]: CP_CLIENT_HEADER_VALUE };

  it('una mutación sin la cabecera da 403, también la pública (login), y no llega al guard', async () => {
    app = build([]);
    const login = await app.inject({ method: 'POST', url: '/cp/login' });
    const change = await app.inject({ method: 'POST', url: '/cp/change' });
    expect([login.statusCode, change.statusCode]).toEqual([403, 403]);
    expect(guardSeen).toEqual([]);
  });

  it('con un valor distinto de la cabecera también da 403', async () => {
    app = build([]);
    const response = await app.inject({ method: 'POST', url: '/cp/change', headers: { [CP_CLIENT_HEADER]: 'otro' } });
    expect(response.statusCode).toBe(403);
  });

  it('con la cabecera correcta pasa y ejecuta el guard de la operación', async () => {
    app = build([]);
    const login = await app.inject({ method: 'POST', url: '/cp/login', headers: header });
    const change = await app.inject({ method: 'POST', url: '/cp/change', headers: header });
    expect([login.statusCode, change.statusCode]).toEqual([200, 200]);
    expect(guardSeen).toEqual(['tenants:suspend']);
  });

  it('GET no exige la cabecera', async () => {
    app = build([]);
    const response = await app.inject({ method: 'GET', url: '/cp/read' });
    expect(response.statusCode).toBe(200);
  });

  it('con lista de orígenes, un Origin ajeno da 403 aunque lleve la cabecera; uno de la lista pasa', async () => {
    app = build(['https://admin.salepilot.co']);
    const foreign = await app.inject({ method: 'POST', url: '/cp/change', headers: { ...header, origin: 'https://evil.example' } });
    const own = await app.inject({ method: 'POST', url: '/cp/change', headers: { ...header, origin: 'https://admin.salepilot.co' } });
    expect([foreign.statusCode, own.statusCode]).toEqual([403, 200]);
  });

  it('con la lista vacía solo rige la cabecera', async () => {
    app = build([]);
    const response = await app.inject({ method: 'POST', url: '/cp/change', headers: { ...header, origin: 'https://cualquiera.example' } });
    expect(response.statusCode).toBe(200);
  });
});
