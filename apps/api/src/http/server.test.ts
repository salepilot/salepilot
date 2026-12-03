import { describe, expect, it, vi } from 'vitest';
import { AppError, rateLimited } from '../shared/errors.js';
import { buildServer } from './server.js';

const build = (isReady: () => Promise<boolean> = async () => true) =>
  buildServer({ config: { LOG_LEVEL: 'silent' }, isReady, silent: true });

const REQUEST_ID = /^req_[0-9A-HJKMNP-TV-Z]{26}$/;

describe('GET /health', () => {
  it('responde 200 sin consultar las dependencias', async () => {
    const isReady = vi.fn(async () => false);
    const app = build(isReady);
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
    expect(isReady).not.toHaveBeenCalled();
  });
});

describe('GET /ready', () => {
  it('responde 200 cuando las dependencias responden', async () => {
    const response = await build(async () => true).inject({ method: 'GET', url: '/ready' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ready' });
  });

  it('responde 503 con ApiError cuando la base no responde', async () => {
    const response = await build(async () => false).inject({ method: 'GET', url: '/ready' });
    expect(response.statusCode).toBe(503);
    const body = response.json();
    expect(body).toMatchObject({ code: 'service_unavailable', requestId: expect.stringMatching(REQUEST_ID) });
    expect(typeof body.message).toBe('string');
  });
});

describe('requestId', () => {
  it('es único por petición y coincide entre la cabecera y el cuerpo del error', async () => {
    const app = build();
    const first = await app.inject({ method: 'GET', url: '/no-existe' });
    const second = await app.inject({ method: 'GET', url: '/no-existe' });
    expect(first.headers['x-request-id']).toMatch(REQUEST_ID);
    expect(first.json().requestId).toBe(first.headers['x-request-id']);
    expect(first.headers['x-request-id']).not.toBe(second.headers['x-request-id']);
  });

  it('también va en la cabecera de las respuestas correctas', async () => {
    const response = await build().inject({ method: 'GET', url: '/health' });
    expect(response.headers['x-request-id']).toMatch(REQUEST_ID);
  });
});

describe('errores', () => {
  it('una ruta inexistente responde 404 con el cuerpo ApiError', async () => {
    const response = await build().inject({ method: 'GET', url: '/no-existe' });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ code: 'not_found', requestId: expect.stringMatching(REQUEST_ID) });
  });

  it('una excepción inesperada responde 500 sin exponer su mensaje', async () => {
    const app = build();
    app.get('/boom', async () => {
      throw new Error('contraseña-de-la-base-123');
    });
    const response = await app.inject({ method: 'GET', url: '/boom' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({ code: 'internal_server_error', requestId: expect.stringMatching(REQUEST_ID) });
    expect(response.body).not.toContain('contraseña-de-la-base-123');
  });

  it('un AppError conserva estado, código y detalles', async () => {
    const app = build();
    app.get('/limite', async () => {
      throw new AppError(402, 'plan_limit_reached', 'Alcanzaste el límite.', { metric: 'messages_month' });
    });
    const response = await app.inject({ method: 'GET', url: '/limite' });
    expect(response.statusCode).toBe(402);
    expect(response.json()).toMatchObject({
      code: 'plan_limit_reached',
      message: 'Alcanzaste el límite.',
      details: { metric: 'messages_month' },
    });
  });

  it('un JSON mal formado responde 400 con bad_request y sin el detalle del analizador', async () => {
    const app = build();
    app.post('/eco', async (request) => request.body);
    const response = await app.inject({
      method: 'POST',
      url: '/eco',
      headers: { 'content-type': 'application/json' },
      payload: '{"roto":',
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'bad_request' });
    expect(response.body).not.toMatch(/JSON|token|position/i);
  });

  it('un cuerpo mayor al límite se rechaza con 4xx y ApiError', async () => {
    const app = build();
    app.post('/eco', async (request) => request.body);
    const response = await app.inject({
      method: 'POST',
      url: '/eco',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ texto: 'x'.repeat(1_100_000) }),
    });
    expect(response.statusCode).toBe(413);
    expect(response.json()).toMatchObject({ code: 'bad_request' });
  });
});

describe('control de Origin en producción', () => {
  const buildProduction = () =>
    buildServer({
      config: {
        LOG_LEVEL: 'silent',
        NODE_ENV: 'production',
        APP_BASE_URL: 'https://panel.example.com',
        CORS_ALLOWED_ORIGINS: ['https://panel.example.com'],
      },
      isReady: async () => true,
      silent: true,
    });

  it('rechaza un Origin ajeno en las rutas de sesión, también con la ruta codificada', async () => {
    const app = buildProduction();
    app.post('/api/v1/auth/logout', async () => ({ ok: true }));

    const allowed = await app.inject({ method: 'POST', url: '/api/v1/auth/logout', headers: { origin: 'https://panel.example.com' } });
    expect(allowed.statusCode).toBe(200);

    const foreign = await app.inject({ method: 'POST', url: '/api/v1/auth/logout', headers: { origin: 'https://store.example.com' } });
    expect(foreign.statusCode).toBe(403);

    const encoded = await app.inject({ method: 'POST', url: '/api/v1/%61uth/logout', headers: { origin: 'https://store.example.com' } });
    expect(encoded.statusCode).toBe(403);
  });

  it('no exige Origin en las rutas que no son de sesión', async () => {
    const app = buildProduction();
    app.post('/api/v1/store/checkout', async () => ({ ok: true }));

    const response = await app.inject({ method: 'POST', url: '/api/v1/store/checkout', headers: { origin: 'https://store.example.com' } });
    expect(response.statusCode).toBe(200);
  });
});

describe('techo global de rutas públicas', () => {
  it('responde 429 con Retry-After al superarlo y deja pasar el resto de rutas', async () => {
    let hits = 0;
    const app = buildServer({
      config: { LOG_LEVEL: 'silent' },
      isReady: async () => true,
      silent: true,
      publicLimiter: async () => {
        hits += 1;
        if (hits > 2) throw rateLimited(30);
      },
    });
    const codes: number[] = [];
    for (let i = 0; i < 4; i += 1) codes.push((await app.inject({ method: 'GET', url: '/api/v1/store/products' })).statusCode);
    expect(codes.slice(0, 2)).not.toContain(429);
    expect(codes.slice(2)).toEqual([429, 429]);
    expect((await app.inject({ method: 'GET', url: '/health' })).statusCode).toBe(200);
    const blocked = await app.inject({ method: 'GET', url: '/api/v1/store/products' });
    expect(blocked.headers['retry-after']).toBe('30');
    expect(hits).toBe(5);
  });
});
