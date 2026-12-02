import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createWebhookTransport } from './network.js';

describe('envío de webhooks fijado a la dirección validada', () => {
  let server: Server;
  let port = 0;
  const seen: Array<{ host: string | undefined; body: string }> = [];

  beforeAll(async () => {
    server = createServer((request, response) => {
      let body = '';
      request.on('data', (chunk: Buffer) => {
        body += chunk.toString('utf8');
      });
      request.on('end', () => {
        seen.push({ host: request.headers.host, body });
        response.statusCode = 204;
        response.end();
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('sin_puerto');
    port = address.port;
  });
  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('se conecta a la dirección dada aunque el nombre no se resuelva, y conserva el Host', async () => {
    const transport = createWebhookTransport();
    const response = await transport.post(`http://hook.invalid:${port}/in`, { 'content-type': 'application/json' }, '{"a":1}', '127.0.0.1');
    expect(response.status).toBe(204);
    expect(seen.at(-1)).toEqual({ host: `hook.invalid:${port}`, body: '{"a":1}' });
  });

  it('rechaza una dirección que no es una IP', async () => {
    const transport = createWebhookTransport();
    await expect(transport.post(`http://hook.invalid:${port}/`, {}, '{}', 'no-es-ip')).rejects.toThrow();
  });
});
