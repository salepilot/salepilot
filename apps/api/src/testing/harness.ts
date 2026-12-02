import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { FastifyInstance } from 'fastify';
import type { Collection, Db } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { CpRole } from '@salepilot/auth-rbac';
import { createFieldCipherFromConfig } from '../infrastructure/crypto/cipherFromConfig.js';
import { TOTP_FIELD } from '../modules/controlplane/application/authUseCases.js';
import { generateTotpSecret, totpCodeAt } from '../modules/controlplane/domain/totp.js';
import { composeApp } from '../compose.js';
import { loadConfig } from '../config/env.js';
import { connectMongo, type MongoConnection } from '../infrastructure/mongo/client.js';
import { newId } from '../shared/ids.js';
import { createAccessTokenService, hashPassword } from '../modules/auth/infrastructure/crypto.js';
import { createMongoSubscriptionStore } from '../modules/plans/infrastructure/mongoSubscriptionStore.js';
import { signMetaBody } from '../modules/channels/domain/rules.js';
import { signEvent } from '../modules/payments/domain/rules.js';
import { createMemoryFileStorage, type MemoryFileStorage } from '../infrastructure/files/memoryFileStorage.js';
import { startGoogleSim, type GoogleSim } from './googleSim.js';
import { startMetaSim, type MetaGrant, type MetaSim } from './metaSim.js';
import { startLlmSim, type LlmSim } from './llmSim.js';
import { startProviderSim, type ProviderSim } from './providerSim.js';
import { UpstreamError, type HttpClient } from '../shared/http/httpClient.js';
import { aiPeriodOf } from '../modules/plans/domain/aiPeriod.js';
import { createEventBus, type EventBus } from '../modules/conversations/infrastructure/eventBus.js';

/** Banco de pruebas de pagos: Mongo en memoria, reloj controlado y un Wompi simulado. Nada sale a la red. */

export type Role = 'owner' | 'admin' | 'agent' | 'viewer';
const ROLE_LIST: readonly Role[] = ['owner', 'admin', 'agent', 'viewer'];

/** Llaves de la cuenta de Wompi de la plataforma en las pruebas de suscripciones (`startHarness({ billing: true })`). */
export const BILLING_KEYS = {
  publicKey: 'pub_test_billingplatform01',
  integritySecret: 'test_integrity_billing_secret',
  eventsSecret: 'test_events_billing_secret',
} as const;

export interface SimTransaction {
  status: string;
  reference: string;
  amountCents: number;
  currency: string;
}

export interface SimCall {
  method: string;
  path: string;
  authorization: string | null;
  body: string;
}

/** Wompi simulado: se configura desde la prueba y registra cada llamada que recibe. */
export interface WompiSim {
  url: string;
  calls: SimCall[];
  transactions: Map<string, SimTransaction>;
  rejectedPublicKeys: Set<string>;
  /** `true`: toda llamada responde 503. */
  down: boolean;
  /** Qué responde `POST /transactions/{id}/void`: aceptar, rechazar (422) o caer (503). */
  voidMode: 'accept' | 'reject' | 'fail';
  reset(): void;
  callsTo(pathPart: string): SimCall[];
}

const startWompiSim = async (): Promise<{ sim: WompiSim; server: Server }> => {
  const sim: WompiSim = {
    url: '',
    calls: [],
    transactions: new Map(),
    rejectedPublicKeys: new Set(),
    down: false,
    voidMode: 'accept',
    reset: () => {
      sim.calls.length = 0;
      sim.transactions.clear();
      sim.rejectedPublicKeys.clear();
      sim.down = false;
      sim.voidMode = 'accept';
    },
    callsTo: (part) => sim.calls.filter((call) => call.path.includes(part)),
  };

  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const path = request.url ?? '';
      const auth = request.headers.authorization;
      sim.calls.push({ method: request.method ?? 'GET', path, authorization: typeof auth === 'string' ? auth : null, body: Buffer.concat(chunks).toString('utf8') });
      const send = (status: number, body: unknown): void => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(JSON.stringify(body));
      };
      if (sim.down) return send(503, {});
      const merchant = /^\/v1\/merchants\/([^/]+)$/.exec(path);
      if (request.method === 'GET' && merchant?.[1] !== undefined) {
        return sim.rejectedPublicKeys.has(decodeURIComponent(merchant[1])) ? send(404, {}) : send(200, { data: { name: 'Comercio' } });
      }
      const voided = /^\/v1\/transactions\/([^/]+)\/void$/.exec(path);
      if (request.method === 'POST' && voided) {
        if (sim.voidMode === 'fail') return send(503, {});
        return sim.voidMode === 'reject' ? send(422, { error: {} }) : send(200, { data: {} });
      }
      const transaction = /^\/v1\/transactions\/([^/]+)$/.exec(path);
      if (request.method === 'GET' && transaction?.[1] !== undefined) {
        const found = sim.transactions.get(decodeURIComponent(transaction[1]));
        return found
          ? send(200, { data: { status: found.status, reference: found.reference, amount_in_cents: found.amountCents, currency: found.currency } })
          : send(404, {});
      }
      return send(404, {});
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('El servidor simulado no abrió un puerto.');
  sim.url = `http://127.0.0.1:${address.port}/v1`;
  return { sim, server };
};

/** Reloj controlado: las pruebas lo avanzan a mano. */
export interface TestClock {
  now(): Date;
  advanceMinutes(minutes: number): void;
}

export const TEST_PASSWORD = 'ClaveSegura123';

export interface TestTenant {
  tenantId: string;
  /** Solo con `users`. */
  emails: Record<Role, string>;
  tokens: Record<Role, string>;
  userIds: Record<Role, string>;
}

export interface SeedOrderInput {
  totalCop?: number;
  paymentStatus?: string;
  orderStatus?: string;
  paymentMethodKind?: string;
  contactId?: string;
  paymentReference?: string | null;
}

export interface SeededOrder {
  id: string;
  orderNumber: string;
  contactId: string;
}

export interface Harness {
  app: FastifyInstance;
  mongo: MongoConnection;
  sim: WompiSim;
  clock: TestClock;
  /** Cambia campos de un documento por `_id` (para montar estados que el flujo normal tarda en producir). */
  patchDoc(collection: string, id: string, set: Record<string, unknown>): Promise<void>;
  /** Documentos de una colección que cumplen el filtro (solo para pruebas). */
  findDocs(collection: string, filter: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
  /** Cuenta documentos de una colección que cumplen el filtro (solo para pruebas). */
  countDocs(collection: string, filter?: Record<string, unknown>): Promise<number>;
  /** Correos que el sistema "envió" (códigos, restablecer, invitaciones), del más antiguo al más nuevo. */
  mails: SentMail[];
  /** Espera a que terminen los envíos en segundo plano. */
  flushMail(): Promise<void>;
  /** Meta simulado (OAuth, cuentas, suscripción y envío). */
  meta: MetaSim;
  /** Avisos en tiempo real al panel (`since(tenantId, 0)` lista lo publicado). */
  events: EventBus;
  /** Transportadoras, Alegra y Siigo simulados. */
  providers: ProviderSim;
  /** Webhooks propios de los negocios: lo enviado, el estado que responden y cómo resuelven sus nombres. */
  webhooks: WebhookSink;
  /** Gemini simulado (`generateContent`): se encolan respuestas y se leen las llamadas recibidas. */
  llm: LlmSim;
  /** Enciende o apaga «hay quien responda por el bot» aunque el modelo simulado esté configurado (por omisión, apagado). */
  setBotResponder(available: boolean): void;
  /** El turno del bot corre cuando la prueba lo pide: espera a que terminen los turnos pendientes (respuesta o traspaso). */
  flushBot(): Promise<void>;
  /** Importaciones y exportaciones corren cuando la prueba lo pide. */
  flushTransfers(): Promise<void>;
  /** Fija los tokens de IA gastados este mes por el negocio (para probar el cupo `ai_tokens`). */
  setAiUsage(tenantId: string, tokens: number): Promise<void>;
  /** Conecta un canal de punta a punta como lo haría el navegador: crea la sesión, autoriza en Meta y vuelve al callback. */
  connectChannel(tenant: TestTenant, input: { type: 'whatsapp' | 'messenger' | 'instagram'; name?: string; grant: Omit<MetaGrant, 'type'>; reconnectChannelId?: string }): Promise<ConnectedChannel>;
  /** Evento del webhook de Meta firmado con el App Secret (o con `signature` a mano; `null` = sin cabecera). */
  metaWebhook(payload: unknown, options?: { signature?: string | null; rawBody?: string }): Promise<ApiResult>;
  /** Desafío GET de verificación del webhook. */
  metaChallenge(query: Record<string, string>): Promise<ApiResult>;
  /** Google simulado (solo con `startHarness({ google: true })`). */
  google: GoogleSim;
  /** Almacenamiento en memoria: se puede ver lo guardado sin disco ni red. */
  files: MemoryFileStorage;
  /** Subida multipart autenticada (`/api/v1`). `fields` son los campos de texto; van antes del archivo, como en un formulario. */
  upload(tenant: TestTenant, role: Role, path: string, file: UploadFile | null, fields?: Record<string, string>, method?: 'POST'): Promise<ApiResult>;
  /** Llamada al API sin sesión de panel (acceso, alta, invitaciones); cookies y cabeceras a mano. */
  call(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown, headers?: Record<string, string>, remoteAddress?: string): Promise<ApiResult>;
  /** Con `users`, cada rol tiene su persona (correo y contraseña `ClaveSegura123`) y el negocio su documento. */
  /** Token de acceso de una persona del negocio (para montar usuarios extra). */
  tokenFor(tenantId: string, userId: string, role: Role): Promise<string>;
  /** Inserta un documento con `_id` de texto. */
  insertDoc(collection: string, doc: { _id: string; [field: string]: unknown }): Promise<void>;
  newTenant(options?: { users?: boolean }): Promise<TestTenant>;
  /** Documento por `_id` (los ids de SalePilot son texto). */
  docById(collection: string, id: string): Promise<Record<string, unknown> | null>;
  seedOrder(tenantId: string, input?: SeedOrderInput): Promise<SeededOrder>;
  /** Llamada autenticada al API (`/api/v1`). */
  api(tenant: TestTenant, role: Role, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResult>;
  /** Evento de Wompi firmado con el secreto de eventos. */
  webhook(tenantId: string, event: SignedEventInput, options?: WebhookOptions): Promise<ApiResult>;
  /** Evento de Wompi para un cobro de suscripción, firmado con el secreto de eventos de la cuenta de la plataforma (`billing: true`). */
  billingWebhook(event: SignedEventInput, options?: WebhookOptions): Promise<ApiResult>;
  /** Dispara un trabajo programado como lo haría el cron de Railway. */
  runJob(name: string): Promise<ApiResult>;
  /** Tienda publicada del negocio con transferencia, contra entrega, un envío y un producto con inventario. */
  newStore(tenant: TestTenant, options?: StoreOptions): Promise<TestStore>;
  /** Llamada pública a la tienda (`/api/v1/store/...`) por el host de su subdominio. */
  shop(store: TestStore, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown, headers?: Record<string, string>, remoteAddress?: string): Promise<ApiResult>;
  /** Carrito con una línea, borrador completo y pedido creado por el checkout (contra entrega o transferencia). */
  placeOrder(store: TestStore, input?: PlaceOrderInput): Promise<PlacedOrder>;
  /** Cuenta del Control Plane con segundo factor ya enrolado. `code()` da el código TOTP vigente según el reloj de la prueba. */
  newCpAccount(options?: { role?: CpRole; email?: string; password?: string; scopes?: Array<{ kind: 'global' } | { kind: 'tenant'; tenantId: string }> }): Promise<TestCpAccount>;
  /** Completa el acceso al Control Plane (contraseña + TOTP) y devuelve el token de acceso y la cookie de refresh. */
  cpLogin(account: TestCpAccount, remoteAddress?: string): Promise<{ accessToken: string; refreshCookie: string; response: ApiResult }>;
  stop(): Promise<void>;
}

export interface TestCpAccount {
  id: string;
  email: string;
  password: string;
  secret: string;
  code(): string;
}

export interface ConnectedChannel {
  /** Estado de la sesión (`createChannelConnectSession`) y del retorno. */
  session: ApiResult;
  callback: ApiResult;
  /** Dirección a la que el API devolvió al panel. */
  location: string;
  /** `id` del canal si quedó conectado. */
  channelId: string | null;
  /** Código de error de la redirección, si falló. */
  error: string | null;
  /** `state` de la sesión (para repetirlo o alterarlo en pruebas). */
  state: string;
  code: string;
}

export interface UploadFile {
  name: string;
  bytes: Buffer;
  contentType: string;
  /** Nombre del campo del archivo (por omisión `file`). */
  field?: string;
}

/** Receptor simulado de los webhooks propios: no hay red; el nombre se resuelve con `addresses`. */
export interface WebhookSink {
  sent: Array<{ url: string; headers: Record<string, string>; body: string }>;
  /** Estado HTTP que responde el negocio; `'down'` = sin conexión. */
  respond: number | 'down';
  /** Direcciones a las que resuelve cada nombre; sin entrada, una pública. `null` = el nombre no resuelve. */
  addresses: Map<string, string[] | null>;
  reset(): void;
}

export interface HarnessOptions {
  /** `'real'`: Wompi apunta a su sandbox y producción reales (validación manual con llaves de prueba); por omisión, el Wompi simulado. */
  wompi?: 'real';
  /** `false`: sin `GEMINI_API_KEY` (el modelo no está disponible). Por omisión, el Gemini simulado está configurado. */
  llm?: boolean;
  /** Arranca un Google simulado y configura el API para usarlo. */
  google?: boolean;
  /** Conecta la cuenta de Wompi de la plataforma (suscripciones) con las llaves de `BILLING_KEYS`. Por omisión, sin conectar (503). */
  billing?: boolean;
  /** Vida máxima (s) del flujo en vivo del asistente de la tienda; por omisión, la de producción. */
  assistantStreamSeconds?: number;
}

export interface SentMail {
  kind: 'login' | 'signup' | 'reset' | 'invitation' | 'order-receipt' | 'store-notice' | 'platform-notice';
  to: string;
  subject?: string;
  text?: string;
  code?: string;
  resetUrl?: string;
  acceptUrl?: string;
  role?: string;
}

export interface StoreOptions {
  stock?: number;
  priceCop?: number;
  taxRate?: number;
  trackInventory?: boolean;
  deliveryCostCop?: number;
}

export interface TestStore {
  tenant: TestTenant;
  slug: string;
  host: string;
  productId: string;
  variantId: string;
  deliveryOptionId: string;
  priceCop: number;
}

export interface PlaceOrderInput {
  quantity?: number;
  paymentMethodKind?: 'cash_on_delivery' | 'bank_transfer';
  phone?: string;
  idempotencyKey?: string;
}

export interface PlacedOrder {
  orderId: string;
  orderNumber: string;
  orderAccessToken: string;
  cartId: string;
  checkoutId: string;
  totalCop: number;
  body: Record<string, unknown>;
}

export interface ApiResult {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  raw: string;
}

export interface SignedEventInput {
  transactionId: string;
  status: string;
  reference: string;
  amountCents: number;
  currency?: string;
  eventsSecret?: string;
  timestamp?: number;
}

export interface WebhookOptions {
  /** Cuerpo exacto a enviar (para firmas inválidas o cuerpos grandes). */
  rawBody?: string;
  checksumHeader?: string;
  remoteAddress?: string;
}

export const WOMPI_KEYS = {
  publicKey: 'pub_test_abcdefgh1234',
  privateKey: 'prv_test_abcdefgh1234',
  eventsSecret: 'test_events_secreto123',
  integritySecret: 'test_integrity_secreto456',
} as const;

/** Colección sin esquema con `_id` de texto, como las de SalePilot. */
const rawCollection = (db: Db, name: string): Collection<{ _id: string; [field: string]: unknown }> => db.collection(name);

const toResult = (status: number, raw: string, headers: Record<string, unknown> = {}): ApiResult => {
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string') flat[key] = value;
    else if (Array.isArray(value)) flat[key] = value.join('; ');
  }
  let body: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) body = Object.fromEntries(Object.entries(parsed));
  } catch {
    body = {};
  }
  return { status, headers: flat, body, raw };
};

/** Cuerpo multipart/form-data: los campos de texto primero y el archivo al final. */
const multipartBody = (boundary: string, file: UploadFile | null, fields: Record<string, string>): Buffer => {
  const CRLF = '\r\n';
  const parts: Buffer[] = [];
  for (const [name, value] of Object.entries(fields)) {
    parts.push(Buffer.from(`--${boundary}${CRLF}content-disposition: form-data; name="${name}"${CRLF}${CRLF}${value}${CRLF}`));
  }
  if (file) {
    const head = `--${boundary}${CRLF}content-disposition: form-data; name="${file.field ?? 'file'}"; filename="${file.name}"${CRLF}content-type: ${file.contentType}${CRLF}${CRLF}`;
    parts.push(Buffer.from(head), file.bytes, Buffer.from(CRLF));
  }
  parts.push(Buffer.from(`--${boundary}--${CRLF}`));
  return Buffer.concat(parts);
};

export const startHarness = async (options: HarnessOptions = {}): Promise<Harness> => {
  const mongod = await MongoMemoryServer.create();
  const { sim, server } = await startWompiSim();
  const googleSim = await startGoogleSim();
  const metaSim = await startMetaSim();
  const llmSim = await startLlmSim();
  const providerSim = await startProviderSim();
  const webhooks: WebhookSink = {
    sent: [],
    respond: 200,
    addresses: new Map(),
    reset: () => {
      webhooks.sent.length = 0;
      webhooks.respond = 200;
      webhooks.addresses.clear();
    },
  };
  const webhookHttp: HttpClient = {
    request: async (request) => {
      const headers: Record<string, string> = { ...(request.headers ?? {}) };
      webhooks.sent.push({ url: request.url, headers, body: typeof request.body === 'string' ? request.body : '' });
      if (webhooks.respond === 'down') throw new UpstreamError('Webhook', 'network');
      const status = webhooks.respond;
      return { status, ok: status >= 200 && status < 300, headers: {}, bytes: () => new Uint8Array(), text: () => '', json: () => ({}) };
    },
  };
  const files = createMemoryFileStorage('https://files.test');
  const pair = generateKeyPairSync('ed25519', {
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    MONGODB_URI: mongod.getUri(),
    MONGODB_DB_NAME: `pagos_${randomBytes(4).toString('hex')}`,
    MONGODB_TIMEOUT_MS: '5000',
    JWT_PRIVATE_KEY: pair.privateKey,
    JWT_PUBLIC_KEY: pair.publicKey,
    CODE_HASH_SECRET: 'x'.repeat(32),
    COOKIE_SECURE: 'false',
    ENCRYPTION_MASTER_KEY: randomBytes(32).toString('base64'),
    META_APP_ID: metaSim.appId,
    META_APP_SECRET: metaSim.appSecret,
    META_VERIFY_TOKEN: metaSim.verifyToken,
    META_OAUTH_URL: metaSim.oauthUrl,
    META_GRAPH_URL: metaSim.url,
    ...(options.llm === false ? {} : { GEMINI_API_KEY: llmSim.apiKey }),
    GEMINI_BASE_URL: llmSim.url,
    ALEGRA_API_URL: `${providerSim.url}/alegra`,
    INVOICE_STAMPING_ENABLED: 'true',
    SIIGO_API_URL: `${providerSim.url}/siigo`,
    SIIGO_PARTNER_ID: providerSim.partnerId,
    SERVIENTREGA_API_URL: `${providerSim.url}/servientrega`,
    COORDINADORA_API_URL: `${providerSim.url}/coordinadora`,
    INTERRAPIDISIMO_API_URL: `${providerSim.url}/interrapidisimo`,
    ...(options.assistantStreamSeconds === undefined ? {} : { ASSISTANT_EVENTS_MAX_STREAM_SECONDS: String(options.assistantStreamSeconds) }),
    LLM_TIMEOUT_MS: '1500',
    LLM_RETRIES: '0',
    ...(options.wompi === 'real' ? {} : { WOMPI_SANDBOX_API_URL: sim.url, WOMPI_LIVE_API_URL: sim.url }),
    ...(options.billing === true
      ? { WOMPI_PLATFORM_PUBLIC_KEY: BILLING_KEYS.publicKey, WOMPI_PLATFORM_INTEGRITY_SECRET: BILLING_KEYS.integritySecret, WOMPI_PLATFORM_EVENTS_SECRET: BILLING_KEYS.eventsSecret }
      : {}),
    JOBS_SECRET: 'j'.repeat(32),
    UPSTREAM_RETRIES: '0',
    UPSTREAM_TIMEOUT_MS: options.wompi === 'real' ? '15000' : '3000',
    WEBAUTHN_RP_ID: 'localhost',
    WEBAUTHN_ORIGINS: 'http://localhost:5173',
    ...(options.google === true
      ? {
          GOOGLE_CLIENT_ID: googleSim.clientId,
          GOOGLE_CLIENT_SECRET: googleSim.clientSecret,
          GOOGLE_REDIRECT_URI: 'https://api.test/api/v1/auth/google/callback',
          GOOGLE_AUTH_URL: googleSim.authUrl,
          GOOGLE_TOKEN_URL: googleSim.tokenUrl,
          GOOGLE_JWKS_URL: googleSim.jwksUrl,
          GOOGLE_ISSUER: googleSim.issuer,
        }
      : {}),
  });
  const mongo = await connectMongo(config);

  let current = Date.now();
  const clock: TestClock = {
    now: () => new Date(current),
    advanceMinutes: (minutes) => {
      current += minutes * 60_000;
    },
  };

  let botResponderOn = false;
  const botQueue: Array<() => Promise<void>> = [];
  const transferQueue: Array<() => Promise<void>> = [];
  const events = createEventBus();
  const mails: SentMail[] = [];
  const pending: Array<Promise<void>> = [];
  const app = await composeApp(config, mongo, {
    clock,
    files,
    events,
    webhookHttp,
    hostResolver: {
      addresses: async (host) => {
        const configured = webhooks.addresses.get(host);
        if (configured === null) throw new Error('El nombre no resuelve.');
        return configured ?? ['93.184.216.34'];
      },
    },
    silent: true,
    botResponder: { available: () => botResponderOn },
    botScheduler: (run) => {
      botQueue.push(run);
    },
    transferScheduler: (run) => {
      transferQueue.push(run);
    },
    background: (task) => {
      pending.push(task.catch(() => undefined));
    },
    mail: {
      sendLoginCode: async ({ to, code }) => void mails.push({ kind: 'login', to, code }),
      sendSignupCode: async ({ to, code }) => void mails.push({ kind: 'signup', to, code }),
      sendPasswordReset: async ({ to, code, resetUrl }) => void mails.push({ kind: 'reset', to, code, resetUrl }),
      sendTeamInvitation: async ({ to, acceptUrl, role }) => void mails.push({ kind: 'invitation', to, acceptUrl, role }),
      sendOrderReceipt: async ({ to, subject, text }) => void mails.push({ kind: 'order-receipt', to, subject, text }),
      sendStoreNotice: async ({ to, subject, text }) => void mails.push({ kind: 'store-notice', to, subject, text }),
      sendPlatformNotice: async ({ to, subject, text }) => void mails.push({ kind: 'platform-notice', to, subject, text }),
    },
  });
  await app.ready();

  const tokens = await createAccessTokenService({
    privateKeyPem: pair.privateKey,
    publicKeyPem: pair.publicKey,
    issuer: config.JWT_ISSUER,
    ttlSeconds: 3600,
  });
  const subscriptions = createMongoSubscriptionStore(mongo.db);
  let orderSeq = 0;
  let passwordHash: string | null = null;
  let shopCalls = 0;

  const harness: Harness = {
    app,
    mongo,
    sim,
    clock,
    google: googleSim,
    meta: metaSim,
    files,
    events,
    providers: providerSim,
    webhooks,
    llm: llmSim,
    setBotResponder: (available) => {
      botResponderOn = available;
    },
    flushBot: async () => {
      while (botQueue.length > 0) {
        await Promise.all(botQueue.splice(0).map((run) => run()));
      }
    },
    flushTransfers: async () => {
      while (transferQueue.length > 0) {
        await Promise.all(transferQueue.splice(0).map((run) => run()));
      }
    },
    setAiUsage: async (tenantId, tokens) => {
      const period = aiPeriodOf(clock.now());
      await rawCollection(mongo.db, 'ai_usage').updateOne(
        { tenantId, period },
        { $set: { tokens, updatedAt: clock.now() }, $setOnInsert: { _id: `${tenantId}:${period}`, expiresAt: new Date(clock.now().getTime() + 400 * 86_400_000) } },
        { upsert: true },
      );
    },

    connectChannel: async (tenant, input) => {
      const session = await harness.api(tenant, 'owner', 'POST', '/channels/connect-sessions', {
        type: input.type,
        name: input.name ?? 'Canal de prueba',
        ...(input.reconnectChannelId === undefined ? {} : { reconnectChannelId: input.reconnectChannelId }),
      });
      const authorizationUrl = typeof session.body['authorizationUrl'] === 'string' ? session.body['authorizationUrl'] : '';
      const state = authorizationUrl === '' ? '' : (new URL(authorizationUrl).searchParams.get('state') ?? '');
      const code = metaSim.grant({ ...input.grant, type: input.type });
      // Como el navegador: vuelve con la cookie que dejó la creación de la sesión.
      const cookie = String(session.headers['set-cookie'] ?? '').split(';')[0] ?? '';
      const callback = await harness.call('GET', `/channels/connect/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`, undefined, { cookie });
      const location = callback.headers['location'] ?? '';
      const query = location === '' ? new URLSearchParams() : new URL(location).searchParams;
      return { session, callback, location, channelId: query.get('connected'), error: query.get('error'), state, code };
    },

    metaWebhook: async (payload, options = {}) => {
      const raw = options.rawBody ?? JSON.stringify(payload);
      const signature = options.signature === undefined ? signMetaBody(metaSim.appSecret, Buffer.from(raw)) : options.signature;
      const response = await app.inject({
        method: 'POST',
        url: '/webhooks/canales/meta',
        headers: { 'content-type': 'application/json', ...(signature === null ? {} : { 'x-hub-signature-256': signature }) },
        payload: raw,
      });
      return toResult(response.statusCode, response.body, response.headers);
    },

    metaChallenge: async (query) => {
      const response = await app.inject({ method: 'GET', url: '/webhooks/canales/meta?' + new URLSearchParams(query).toString() });
      return toResult(response.statusCode, response.body, response.headers);
    },

    upload: async (tenant, role, path, file, fields = {}) => {
      const boundary = '----salepilot' + randomBytes(8).toString('hex');
      const response = await app.inject({
        method: 'POST',
        url: `/api/v1${path}`,
        headers: { authorization: `Bearer ${tenant.tokens[role]}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
        payload: multipartBody(boundary, file, fields),
      });
      return toResult(response.statusCode, response.body, response.headers);
    },

    docById: (collection, id) => rawCollection(mongo.db, collection).findOne({ _id: id }),

    mails,
    flushMail: async () => {
      await Promise.all(pending.splice(0));
    },
    call: async (method, path, body, headers = {}, remoteAddress) => {
      const response = await app.inject({
        method,
        url: '/api/v1' + path,
        headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
        ...(remoteAddress === undefined ? {} : { remoteAddress }),
        ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
      });
      return toResult(response.statusCode, response.body, response.headers);
    },

    newCpAccount: async (options = {}) => {
      const id = newId('cpa');
      const email = options.email ?? `${id.toLowerCase()}@cp.test`;
      const password = options.password ?? 'ClaveDelControl2026';
      const secret = generateTotpSecret();
      await rawCollection(mongo.db, 'cp_accounts').insertOne({
        _id: id,
        id,
        email,
        fullName: 'Cuenta de prueba',
        role: options.role ?? 'SUPER_ADMIN',
        extraPermissions: [],
        scopes: options.scopes ?? [{ kind: 'global' }],
        passwordHash: await hashPassword(password),
        totpSecretEnc: createFieldCipherFromConfig(config).encrypt(TOTP_FIELD, secret),
        lastTotpStep: 0,
        disabled: false,
        createdAt: new Date(),
      });
      return { id, email, password, secret, code: () => totpCodeAt(secret, clock.now()) ?? '' };
    },

    cpLogin: async (account, remoteAddress) => {
      const first = await harness.call('POST', '/cp/auth/login', { email: account.email, password: account.password }, {}, remoteAddress);
      const second = await harness.call('POST', '/cp/auth/mfa/verify', { mfaToken: first.body['mfaToken'], code: account.code() }, {}, remoteAddress);
      return {
        accessToken: String(second.body['accessToken']),
        refreshCookie: /cp_refresh=([^;]+)/.exec(second.headers['set-cookie'] ?? '')?.[1] ?? '',
        response: second,
      };
    },

    tokenFor: async (tenantId, userId, role) => (await tokens.issue({ userId, tenantId, role })).token,

    insertDoc: async (collection, doc) => {
      await rawCollection(mongo.db, collection).insertOne(doc);
    },

    countDocs: async (collection, filter = {}) => rawCollection(mongo.db, collection).countDocuments(filter),

    findDocs: async (collection, filter) => (await rawCollection(mongo.db, collection).find(filter).toArray()).map((doc) => ({ ...doc })),

    patchDoc: async (collection, id, set) => {
      await rawCollection(mongo.db, collection).updateOne({ _id: id }, { $set: set });
    },

    newTenant: async (options = {}) => {
      const tenantId = newId('ten');
      const emails: Record<Role, string> = { owner: '', admin: '', agent: '', viewer: '' };
      if (options.users === true) {
        passwordHash ??= await hashPassword(TEST_PASSWORD);
        await rawCollection(mongo.db, 'tenants').insertOne({ _id: tenantId, name: 'Negocio ' + tenantId.slice(-6), onboardingStatus: 'not_started' });
      }
      await subscriptions.ensureTrial(tenantId, clock.now());
      const issued: Record<Role, string> = { owner: '', admin: '', agent: '', viewer: '' };
      const userIds: Record<Role, string> = { owner: '', admin: '', agent: '', viewer: '' };
      for (const role of ROLE_LIST) {
        const userId = newId('usr');
        userIds[role] = userId;
        await rawCollection(mongo.db, 'memberships').insertOne({ _id: newId('mem'), tenantId, userId, role, createdAt: clock.now() });
        issued[role] = (await tokens.issue({ userId, tenantId, role })).token;
        if (options.users === true) {
          emails[role] = role + '-' + userId.slice(-8).toLowerCase() + '@ejemplo.co';
          await rawCollection(mongo.db, 'users').insertOne({ _id: userId, email: emails[role], fullName: 'Persona ' + role, passwordHash, avatarUrl: null, identities: [], createdAt: clock.now() });
        }
      }
      const tenant: TestTenant = { tenantId, emails, tokens: issued, userIds };
      // Crea la configuración de la tienda (la dirección de retorno del cobro sale de su slug).
      await harness.api(tenant, 'owner', 'GET', '/store-settings/payments');
      return tenant;
    },

    seedOrder: async (tenantId, input = {}) => {
      orderSeq += 1;
      const now = clock.now();
      const contactId = input.contactId ?? newId('con');
      if (input.contactId === undefined) {
        await rawCollection(mongo.db, 'contacts').insertOne({
          _id: contactId,
          tenantId,
          fullName: 'Persona de Prueba',
          phone: `+5730000${String(orderSeq).padStart(5, '0')}`,
          phoneKey: `+5730000${String(orderSeq).padStart(5, '0')}`,
          email: null,
          channel: 'webchat',
          tags: [],
          notes: null,
          totalOrdersCount: 0,
          totalSpentCop: 0,
          searchText: 'persona de prueba',
          createdAt: now,
          erasedAt: null,
        });
      }
      const id = newId('ord');
      const orderNumber = `PED-${String(100000 + orderSeq)}`;
      const totalCop = input.totalCop ?? 199_000;
      await rawCollection(mongo.db, 'orders').insertOne({
        _id: id,
        id,
        tenantId,
        orderNumber,
        checkoutId: newId('chk'),
        contactId,
        conversationId: null,
        contactName: 'Persona de Prueba',
        contactPhone: '+573000000000',
        orderStatus: input.orderStatus ?? 'pending_confirmation',
        paymentStatus: input.paymentStatus ?? 'pending',
        items: [{ id: newId('prd'), name: 'Producto de prueba', quantity: 1, unitPriceCop: totalCop, totalPriceCop: totalCop }],
        subtotalCop: totalCop,
        taxAmountCop: 0,
        shippingCostCop: 0,
        totalCop,
        shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', department: 'Cundinamarca', notes: null },
        paymentMethodKind: input.paymentMethodKind ?? 'bank_transfer',
        trackingNumber: null,
        carrier: null,
        cancelReason: null,
        stockLines: [],
        stockReleased: false,
        termsAcceptedAt: now,
        dataProcessingAcceptedAt: now,
        policiesVersion: 1,
        createdAt: now,
        paidAt: null,
        paymentReference: input.paymentReference ?? null,
        refundedCop: 0,
        searchText: 'persona de prueba',
      });
      return { id, orderNumber, contactId };
    },

    api: async (tenant, role, method, path, body, headers = {}) => {
      const response = await app.inject({
        method,
        url: `/api/v1${path}`,
        headers: { authorization: `Bearer ${tenant.tokens[role]}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
        ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
      });
      return toResult(response.statusCode, response.body, response.headers);
    },

    webhook: async (tenantId, event, options = {}) => {
      const timestamp = event.timestamp ?? Math.floor(clock.now().getTime() / 1000);
      const data = { transaction: { id: event.transactionId, status: event.status, amount_in_cents: event.amountCents, reference: event.reference, currency: event.currency ?? 'COP' } };
      const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
      const checksum = signEvent(data, properties, timestamp, event.eventsSecret ?? WOMPI_KEYS.eventsSecret);
      const payload = options.rawBody ?? JSON.stringify({ event: 'transaction.updated', data, signature: { properties, checksum }, timestamp });
      const response = await app.inject({
        method: 'POST',
        url: `/webhooks/pagos/${tenantId}`,
        headers: { 'content-type': 'application/json', ...(options.checksumHeader === undefined ? {} : { 'x-event-checksum': options.checksumHeader }) },
        payload,
        ...(options.remoteAddress === undefined ? {} : { remoteAddress: options.remoteAddress }),
      });
      return toResult(response.statusCode, response.body, response.headers);
    },

    billingWebhook: async (event, options = {}) => {
      const timestamp = event.timestamp ?? Math.floor(clock.now().getTime() / 1000);
      const data = { transaction: { id: event.transactionId, status: event.status, amount_in_cents: event.amountCents, reference: event.reference, currency: event.currency ?? 'COP' } };
      const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
      const checksum = signEvent(data, properties, timestamp, event.eventsSecret ?? BILLING_KEYS.eventsSecret);
      const payload = options.rawBody ?? JSON.stringify({ event: 'transaction.updated', data, signature: { properties, checksum }, timestamp });
      const response = await app.inject({
        method: 'POST',
        url: '/webhooks/suscripciones',
        headers: { 'content-type': 'application/json', ...(options.checksumHeader === undefined ? {} : { 'x-event-checksum': options.checksumHeader }) },
        payload,
        ...(options.remoteAddress === undefined ? {} : { remoteAddress: options.remoteAddress }),
      });
      return toResult(response.statusCode, response.body, response.headers);
    },

    newStore: async (tenant, options = {}) => {
      const settings = await harness.api(tenant, 'owner', 'GET', '/store-settings/payments');
      const doc = await rawCollection(mongo.db, 'store_settings').findOne({ tenantId: tenant.tenantId });
      const slug = typeof doc?.['slug'] === 'string' ? doc['slug'] : '';
      if (settings.status !== 200 || slug === '') throw new Error('La tienda de prueba no se creó.');
      const manual = await harness.api(tenant, 'owner', 'PUT', '/store-settings/payments/manual', {
        bankTransfer: { isEnabled: true, bankName: 'Banco de Prueba', accountNumber: '123456', holderName: 'Negocio de Prueba', instructions: 'Envía el comprobante.' },
        cashOnDelivery: { isEnabled: true, instructions: '' },
      });
      if (manual.status !== 200) throw new Error('No se guardaron los pagos manuales: ' + manual.raw);
      const delivery = await harness.api(tenant, 'owner', 'PUT', '/store-settings/delivery-options', {
        items: [{ name: 'Envío nacional', costCop: options.deliveryCostCop ?? 12_000, estimatedDays: '2 a 4 días hábiles', isEnabled: true }],
      });
      const optionId = Array.isArray(delivery.body['items']) ? String(Object(delivery.body['items'][0])['id']) : '';
      const priceCop = options.priceCop ?? 119_000;
      const product = await harness.api(tenant, 'owner', 'POST', '/catalog/products', {
        title: 'Producto de prueba',
        slug: 'producto-de-prueba',
        descriptionHtml: '<p>Descripción</p>',
        status: 'active',
        categoryId: null,
        collectionIds: [],
        tags: [],
        images: [],
        seoTitle: '',
        seoDescription: '',
        optionNames: [],
        trackInventory: options.trackInventory ?? true,
        tax: { kind: 'iva', applies: true, ratePercentage: options.taxRate ?? 19 },
        variants: [{ title: 'Único', sku: 'SKU-1', priceCop, compareAtPriceCop: null, quantity: options.stock ?? 5, options: [] }],
      });
      if (product.status !== 201 && product.status !== 200) throw new Error('No se creó el producto: ' + product.raw);
      const variants = product.body['variants'];
      const variantId = Array.isArray(variants) ? String(Object(variants[0])['id']) : '';
      await rawCollection(mongo.db, 'store_settings').updateOne({ tenantId: tenant.tenantId }, { $set: { status: 'published' } });
      return { tenant, slug, host: slug + '.localhost', productId: String(product.body['id']), variantId, deliveryOptionId: optionId, priceCop };
    },

    shop: async (store, method, path, body, headers = {}, remoteAddress) => {
      shopCalls += 1;
      const response = await app.inject({
        method,
        url: '/api/v1/store' + path,
        headers: { host: store.host, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
        // Cada llamada llega de una IP distinta salvo que la prueba fije una: así los límites por IP no mezclan pruebas.
        remoteAddress: remoteAddress ?? `10.9.${Math.floor(shopCalls / 250) % 250}.${(shopCalls % 250) + 1}`,
        ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
      });
      return toResult(response.statusCode, response.body, response.headers);
    },

    placeOrder: async (store, input = {}) => {
      const cart = await harness.shop(store, 'POST', '/carts');
      const cartId = String(cart.body['id']);
      const added = await harness.shop(store, 'POST', '/carts/' + cartId + '/items', { productId: store.productId, variantId: store.variantId, quantity: input.quantity ?? 1 });
      if (added.status !== 200) throw new Error('No se agregó al carrito: ' + added.raw);
      const draft = await harness.shop(store, 'POST', '/checkouts', { cartId });
      if (draft.status !== 201) throw new Error('No se creó el borrador: ' + draft.raw);
      const checkoutId = String(draft.body['id']);
      const config = await harness.shop(store, 'GET', '/config');
      const filled = await harness.shop(store, 'PATCH', '/checkouts/' + checkoutId, {
        contact: { fullName: 'Persona de Prueba', email: 'persona@ejemplo.co', phone: input.phone ?? '+573001234567' },
        shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá', department: 'Cundinamarca', notes: '' },
        deliveryOptionId: store.deliveryOptionId,
        paymentMethodKind: input.paymentMethodKind ?? 'cash_on_delivery',
        acceptTerms: true,
        acceptDataProcessing: true,
        policiesVersion: Number(config.body['policiesVersion']),
      });
      if (filled.status !== 200) throw new Error('No se completó el borrador: ' + filled.raw);
      const done = await harness.shop(store, 'POST', '/checkouts/' + checkoutId + '/complete', undefined, { 'idempotency-key': input.idempotencyKey ?? 'clave-checkout-' + checkoutId });
      if (done.status !== 200) throw new Error('No se completó el checkout: ' + done.raw);
      const order = Object(done.body['order']);
      return { orderId: String(order['id']), orderNumber: String(order['orderNumber']), orderAccessToken: String(done.body['orderAccessToken']), cartId, checkoutId, totalCop: Number(order['totalCop']), body: done.body };
    },

    runJob: async (name) => {
      const response = await app.inject({ method: 'POST', url: `/internal/jobs/${name}`, headers: { authorization: `Bearer ${'j'.repeat(32)}` } });
      return toResult(response.statusCode, response.body, response.headers);
    },

    stop: async () => {
      await app.close();
      await mongo.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await googleSim.stop();
      await metaSim.stop();
      await llmSim.stop();
      await providerSim.stop();
      await mongod.stop();
    },
  };
  return harness;
};

/** Conecta las llaves de prueba del negocio contra el Wompi simulado. */
export const connectWompi = (harness: Harness, tenant: TestTenant): Promise<ApiResult> =>
  harness.api(tenant, 'owner', 'PUT', '/store-settings/payments/wompi', { ...WOMPI_KEYS });

/** Pedido pagado en línea de punta a punta: conecta, pide el enlace y confirma el pago por el webhook. Devuelve ids para reembolsar. */
export const payOrderOnline = async (
  harness: Harness,
  tenant: TestTenant,
  input: { totalCop?: number; transactionId?: string } = {},
): Promise<{ order: SeededOrder; reference: string; transactionId: string; amountCents: number }> => {
  const order = await harness.seedOrder(tenant.tenantId, { totalCop: input.totalCop ?? 199_000 });
  const link = await harness.api(tenant, 'owner', 'POST', `/orders/${order.id}/payment-link`);
  const url = new URL(String(link.body['url']));
  const reference = url.searchParams.get('reference') ?? '';
  const amountCents = Number(url.searchParams.get('amount-in-cents'));
  const transactionId = input.transactionId ?? newId('trx');
  harness.sim.transactions.set(transactionId, { status: 'APPROVED', reference, amountCents, currency: 'COP' });
  await harness.webhook(tenant.tenantId, { transactionId, status: 'APPROVED', reference, amountCents });
  return { order, reference, transactionId, amountCents };
};

/** Campos cifrados de un documento de `payment_providers`, comprobados en ejecución. */
export const sealedFieldsOf = (doc: unknown): Record<string, string> => {
  const result: Record<string, string> = {};
  if (typeof doc === 'object' && doc !== null && 'sealed' in doc && typeof doc.sealed === 'object' && doc.sealed !== null) {
    for (const [key, value] of Object.entries(doc.sealed)) if (typeof value === 'string') result[key] = value;
  }
  return result;
};
