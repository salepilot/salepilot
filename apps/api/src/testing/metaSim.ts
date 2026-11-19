import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';

/** Lo que Meta "autoriza" a una persona en una prueba. */
export interface MetaGrant {
  type: 'whatsapp' | 'messenger' | 'instagram';
  /** `phone_number_id` en WhatsApp; id de la página en Messenger; id de la cuenta de Instagram. */
  externalId: string;
  /** Cuenta de WhatsApp Business (WhatsApp) o id de la página (Instagram). */
  parentId?: string;
  displayPhone?: string;
  username?: string;
  /** Sin cuentas: la persona no eligió ningún activo. */
  empty?: boolean;
}

export interface MetaSimCall {
  method: string;
  path: string;
  authorization: string | null;
  body: string;
}

/** Archivo que Meta "tiene guardado" para un mensaje entrante. */
export interface SimMedia {
  bytes: Buffer;
  /** Tamaño que Meta anuncia al pedir los datos del archivo (por omisión, el real). */
  reportedSize?: number;
  /** Respuesta del archivo: `ok`, caída (503) o un redireccionamiento a otro host. */
  mode?: 'ok' | 'down' | 'redirect';
}

export type SendMode = 'ok' | 'down' | { rejectWithCode: number };

/** Meta simulado por HTTP local: OAuth, descubrimiento de cuenta, suscripción y envío de mensajes. Nada sale a la red. */
export interface MetaSim {
  url: string;
  oauthUrl: string;
  appId: string;
  appSecret: string;
  verifyToken: string;
  calls: MetaSimCall[];
  /** Mensajes que el API envió (cuerpo ya leído). */
  sent: Array<{ sendId: string; authorization: string | null; body: Record<string, unknown> }>;
  sendMode: SendMode;
  /** `true`: el intercambio de código responde 503. */
  oauthDown: boolean;
  /** Archivos entrantes por id (WhatsApp: se piden los datos y luego la dirección) y por nombre (Messenger e Instagram: dirección directa). */
  media: Map<string, SimMedia>;
  /** Direcciones que Meta anuncia para un id de archivo y que se descargan de verdad; por omisión, la del propio simulador. */
  mediaUrlOverride: Map<string, string>;
  /** Nombres de perfil por id de persona (Messenger e Instagram); `null` = Meta responde un error. */
  profiles: Map<string, { name?: string; first_name?: string; last_name?: string; username?: string } | null>;
  /** Autorización con la que se pidió cada archivo (para comprobar que solo viaja el token donde corresponde). */
  mediaAuthorizations: Array<{ path: string; authorization: string | null }>;
  /** Registra lo que se autorizará y devuelve el `code` que Meta entregaría al retorno. */
  grant(grant: MetaGrant): string;
  reset(): void;
  stop(): Promise<void>;
}

const readBody = (request: IncomingMessage): Promise<string> =>
  new Promise((resolve) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });

export const startMetaSim = async (): Promise<MetaSim> => {
  const grants = new Map<string, MetaGrant>();
  let counter = 0;
  const sim: MetaSim = {
    url: '',
    oauthUrl: '',
    appId: 'app_test_123',
    appSecret: 'app_secret_test_0123456789',
    verifyToken: 'verify_token_test_0123456789',
    calls: [],
    sent: [],
    sendMode: 'ok',
    oauthDown: false,
    media: new Map(),
    mediaUrlOverride: new Map(),
    profiles: new Map(),
    mediaAuthorizations: [],
    grant: (grant) => {
      counter += 1;
      const code = `code_${counter}_${randomBytes(4).toString('hex')}`;
      grants.set(code, grant);
      return code;
    },
    reset: () => {
      sim.calls.length = 0;
      sim.sent.length = 0;
      sim.sendMode = 'ok';
      sim.oauthDown = false;
      sim.media.clear();
      sim.mediaUrlOverride.clear();
      sim.profiles.clear();
      sim.mediaAuthorizations.length = 0;
    },
    stop: () => new Promise((resolve) => server.close(() => resolve())),
  };

  const grantOfToken = (authorization: string | undefined): MetaGrant | null => {
    const token = authorization?.replace(/^Bearer\s+/i, '') ?? '';
    const code = token.replace(/^(person|page)_/, '');
    return grants.get(code) ?? null;
  };

  const server: Server = createServer(async (request, response) => {
    const body = await readBody(request);
    const url = new URL(request.url ?? '/', 'http://sim');
    const path = url.pathname;
    const authorization = typeof request.headers.authorization === 'string' ? request.headers.authorization : null;
    sim.calls.push({ method: request.method ?? 'GET', path, authorization, body });
    const send = (status: number, payload: unknown): void => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(payload));
    };
    const sendBytes = (bytes: Buffer): void => {
      response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(bytes.length) });
      response.end(bytes);
    };

    // Archivos: la dirección real que Meta anuncia (con token en WhatsApp) y la directa de Messenger e Instagram (sin token).
    const file = /^\/(mediafiles|cdn)\/([^/]+)$/.exec(path);
    if (request.method === 'GET' && file?.[2] !== undefined) {
      const id = decodeURIComponent(file[2]);
      sim.mediaAuthorizations.push({ path, authorization });
      const stored = sim.media.get(id);
      if (!stored) return send(404, {});
      if (stored.mode === 'down') return send(503, {});
      if (stored.mode === 'redirect') {
        response.writeHead(302, { location: 'https://attacker.example/steal' });
        return response.end();
      }
      return sendBytes(stored.bytes);
    }

    if (request.method === 'POST' && path === '/oauth/access_token') {
      if (sim.oauthDown) return send(503, {});
      const form = new URLSearchParams(body);
      const code = form.get('code') ?? '';
      if (form.get('client_secret') !== sim.appSecret || !grants.has(code)) return send(400, { error: { code: 100 } });
      return send(200, { access_token: `person_${code}`, token_type: 'bearer' });
    }
    if (request.method === 'GET' && path === '/debug_token') {
      const grant = grantOfToken(url.searchParams.get('input_token') ?? undefined);
      if (!grant || grant.empty === true || grant.type !== 'whatsapp') return send(200, { data: { granular_scopes: [] } });
      return send(200, { data: { granular_scopes: [{ scope: 'whatsapp_business_management', target_ids: [grant.parentId ?? 'waba_1'] }] } });
    }
    const phones = /^\/([^/]+)\/phone_numbers$/.exec(path);
    if (request.method === 'GET' && phones) {
      const grant = grantOfToken(authorization ?? undefined);
      return send(200, { data: grant && grant.type === 'whatsapp' ? [{ id: grant.externalId, display_phone_number: grant.displayPhone ?? '+57 300 000 0000' }] : [] });
    }
    if (request.method === 'GET' && path === '/me/accounts') {
      const grant = grantOfToken(authorization ?? undefined);
      if (!grant || grant.empty === true || grant.type === 'whatsapp') return send(200, { data: [] });
      const code = (authorization ?? '').replace(/^Bearer\s+person_/, '');
      const page =
        grant.type === 'instagram'
          ? { id: grant.parentId ?? 'page_1', name: 'Página', access_token: `page_${code}`, instagram_business_account: { id: grant.externalId, username: grant.username ?? 'mi_tienda' } }
          : { id: grant.externalId, name: 'Página de la tienda', access_token: `page_${code}` };
      return send(200, { data: [page] });
    }
    if (/\/subscribed_apps$/.test(path)) return send(200, { success: true });
    const messages = /^\/([^/]+)\/messages$/.exec(path);
    if (request.method === 'POST' && messages?.[1] !== undefined) {
      const parsed: unknown = JSON.parse(body === '' ? '{}' : body);
      const record = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? Object.fromEntries(Object.entries(parsed)) : {};
      sim.sent.push({ sendId: decodeURIComponent(messages[1]), authorization, body: record });
      if (sim.sendMode === 'down') return send(503, {});
      if (typeof sim.sendMode === 'object') return send(400, { error: { code: sim.sendMode.rejectWithCode, message: 'rechazado' } });
      const id = `wamid.${randomBytes(6).toString('hex')}`;
      return send(200, record['messaging_product'] === 'whatsapp' ? { messages: [{ id }] } : { recipient_id: '1', message_id: id });
    }
    // Datos de un archivo de WhatsApp (`GET /{id}`) o perfil de una persona (`GET /{id}?fields=…`).
    const single = /^\/([^/]+)$/.exec(path);
    if (request.method === 'GET' && single?.[1] !== undefined) {
      const id = decodeURIComponent(single[1]);
      const stored = sim.media.get(id);
      if (stored) {
        if (stored.mode === 'down') return send(503, {});
        return send(200, { url: sim.mediaUrlOverride.get(id) ?? `${sim.url}/mediafiles/${encodeURIComponent(id)}`, mime_type: 'application/octet-stream', file_size: stored.reportedSize ?? stored.bytes.length });
      }
      if (sim.profiles.has(id)) {
        const profile = sim.profiles.get(id);
        return profile ? send(200, profile) : send(400, { error: { code: 100 } });
      }
    }
    return send(404, {});
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('El servidor simulado no abrió un puerto.');
  sim.url = `http://127.0.0.1:${address.port}`;
  sim.oauthUrl = `${sim.url}/dialog/oauth`;
  return sim;
};
