import { createServer, type Server } from 'node:http';

/** Llamada que el API hizo a un proveedor simulado (cuerpo ya leído). */
export interface ProviderCall {
  provider: 'servientrega' | 'coordinadora' | 'interrapidisimo' | 'alegra' | 'siigo';
  method: string;
  path: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

/**
 * Transportadoras, Alegra y Siigo simulados por HTTP local. Reglas mágicas (solo de pruebas): una clave igual a `credencial-invalida` se
 * rechaza (401); una dirección con «sin cobertura» o «datos incompletos» rechaza la guía; una dirección con «sin datos fiscales» rechaza la
 * factura. Nada sale a la red.
 */
export interface ProviderSim {
  url: string;
  partnerId: string;
  calls: ProviderCall[];
  /** `true`: todo responde 503. */
  down: boolean;
  /** Milisegundos que tarda en responder crear una guía o emitir una factura (para probar peticiones a la vez). */
  delayMs: number;
  /** `true`: el proveedor ya no reconoce las credenciales guardadas (401 en todo). */
  authRevoked: boolean;
  /** Estado de la DIAN que informa Siigo al emitir. */
  siigoStamp: 'Accepted' | 'Draft' | 'Rejected';
  callsTo(provider: ProviderCall['provider'], pathPart?: string): ProviderCall[];
  reset(): void;
  stop(): Promise<void>;
}

export const INVALID_SECRET = 'credencial-invalida';

const asRecord = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value)) : {});
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

export const startProviderSim = async (): Promise<ProviderSim> => {
  let counter = 1000;
  const sim: ProviderSim = {
    url: '',
    partnerId: 'SalePilotPrueba',
    calls: [],
    down: false,
    delayMs: 0,
    authRevoked: false,
    siigoStamp: 'Accepted',
    callsTo: (provider, part) => sim.calls.filter((call) => call.provider === provider && (part === undefined || call.path.includes(part))),
    reset: () => {
      sim.calls.length = 0;
      sim.down = false;
      sim.authRevoked = false;
      sim.delayMs = 0;
      sim.siigoStamp = 'Accepted';
    },
    stop: async () => undefined,
  };

  const server: Server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const send = (status: number, body: unknown): void => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(JSON.stringify(body));
      };
      const [, provider, ...rest] = (request.url ?? '').split('?')[0]?.split('/') ?? [];
      const path = `/${rest.join('/')}`;
      let body: Record<string, unknown> = {};
      try {
        body = asRecord(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        body = {};
      }
      const headers: Record<string, string> = {};
      for (const [name, value] of Object.entries(request.headers)) if (typeof value === 'string') headers[name] = value;
      const known = provider === 'servientrega' || provider === 'coordinadora' || provider === 'interrapidisimo' || provider === 'alegra' || provider === 'siigo';
      if (!known) return send(404, {});
      sim.calls.push({ provider, method: request.method ?? 'GET', path, headers, body });
      if (sim.down) return send(503, {});
      if (sim.authRevoked) return send(401, {});

      const respond = (status: number, payload: unknown): void => {
        if (sim.delayMs > 0) setTimeout(() => send(status, payload), sim.delayMs);
        else send(status, payload);
      };
      const basicSecret = (): string => Buffer.from((headers['authorization'] ?? '').replace(/^Basic /, ''), 'base64').toString('utf8').split(':').slice(1).join(':');

      if (provider === 'siigo') {
        if (path === '/auth' && request.method === 'POST') {
          if (headers['partner-id'] !== sim.partnerId) return send(400, { code: 'partner_required' });
          return text(body['access_key']) === INVALID_SECRET ? send(401, {}) : send(201, { access_token: 'siigo-token-1', expires_in: 86400, token_type: 'Bearer' });
        }
        if (path === '/v1/invoices' && request.method === 'POST') {
          if (headers['authorization'] !== 'siigo-token-1' || headers['partner-id'] !== sim.partnerId) return send(401, {});
          if (text(asRecord(asRecord(body['customer'])['address'])['line']).includes('sin datos fiscales')) return send(422, { code: 'missing_fiscal_data' });
          counter += 1;
          return respond(201, { name: `FV-1-${counter}`, public_url: `https://siigo.test/factura/${counter}`, stamp: { status: sim.siigoStamp } });
        }
        return send(404, {});
      }

      if (provider === 'alegra') {
        if (basicSecret() === INVALID_SECRET) return send(401, {});
        if (path === '/company' && request.method === 'GET') return send(200, { name: 'Negocio de prueba' });
        if (path === '/invoices' && request.method === 'POST') {
          const address = asRecord(asRecord(body['client'])['address']);
          if (text(address['address']).includes('sin datos fiscales')) return send(422, { code: 'missing_fiscal_data' });
          counter += 1;
          return respond(201, { id: counter, numberTemplate: { fullNumber: `FE-${counter}` }, pdf: `https://alegra.test/FE-${counter}.pdf` });
        }
        return send(404, {});
      }

      // Transportadoras: protocolo genérico de SalePilot.
      if (basicSecret() === INVALID_SECRET) return send(401, {});
      if (path === '/account' && request.method === 'GET') return send(200, { ok: true });
      if (path === '/shipments' && request.method === 'POST') {
        const line = text(asRecord(body['address'])['line']);
        if (line.includes('sin cobertura')) return send(422, { code: 'no_coverage', message: 'texto crudo del proveedor que nunca debe verse' });
        if (line.includes('datos incompletos')) return send(422, { code: 'invalid_data' });
        counter += 1;
        return respond(201, { trackingNumber: `220${counter}`, trackingUrl: `https://rastreo.test/${provider}/220${counter}` });
      }
      return send(404, {});
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('El simulador de proveedores no abrió un puerto.');
  sim.url = `http://127.0.0.1:${address.port}`;
  sim.stop = () => new Promise<void>((resolve) => server.close(() => resolve()));
  return sim;
};
