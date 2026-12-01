import { z } from 'zod';
import { UpstreamError, type HttpClient, type HttpResponse } from '../../../shared/http/httpClient.js';
import type { ProviderGateways } from '../application/ports.js';
import type { CarrierProvider, InvoiceProvider, InvoiceRequest, InvoiceResult, ProviderSecrets, ShipmentRequest, ShipmentResult } from '../domain/types.js';

export interface ProviderGatewayOptions {
  alegraUrl: string;
  siigoUrl: string;
  /** `Partner-Id` de SalePilot como aliado de Siigo; sin él, Siigo no se puede usar. */
  siigoPartnerId: string | undefined;
  /** Dirección del adaptador de cada transportadora; sin dirección, esa transportadora no está disponible. */
  carrierUrls: Readonly<Partial<Record<CarrierProvider, string>>>;
  http: HttpClient;
  /**
   * Enviar la factura a la autoridad tributaria (timbrado). Apagado crea un borrador en el proveedor: el mapeo fiscal
   * (identificación del cliente e impuestos por línea) se valida con una cuenta real antes de encenderlo.
   */
  stampInvoices: boolean;
}

/** Fecha del documento en la zona del negocio: en UTC, una venta de la noche quedaría fechada al día siguiente. */
const invoiceDate = (at: Date): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(at);

/** Lo que se factura: los productos y, si lo hubo, el envío. Debe sumar lo que se cobró. */
const invoiceLines = (request: InvoiceRequest): Array<{ name: string; quantity: number; priceCop: number }> => [
  ...request.items.map((item) => ({ name: item.name, quantity: item.quantity, priceCop: item.unitPriceCop })),
  ...(request.shippingCostCop > 0 ? [{ name: 'Envío', quantity: 1, priceCop: request.shippingCostCop }] : []),
];

const addsUp = (request: InvoiceRequest): boolean => invoiceLines(request).reduce((sum, line) => sum + line.priceCop * line.quantity, 0) === request.totalCop;

const TOTAL_MISMATCH_REASON = 'Los valores del pedido no suman su total. Revisa el pedido antes de facturarlo.';

const trimSlash = (url: string): string => url.replace(/\/+$/, '');
const basic = (user: string, password: string): string => `Basic ${Buffer.from(`${user}:${password}`, 'utf8').toString('base64')}`;
const httpsOrNull = (value: string | null | undefined): string | null => (value && value.startsWith('https://') ? value : null);

/** 429 y 5xx no dicen nada de las credenciales ni de la solicitud: son un fallo del proveedor (502), no un rechazo. */
const failIfProviderDown = (provider: string, response: HttpResponse): void => {
  if (response.status === 429 || response.status >= 500) throw new UpstreamError(provider, 'status', response.status);
};

const readJson = (provider: string, response: HttpResponse): unknown => {
  try {
    return response.json();
  } catch {
    throw new UpstreamError(provider, 'invalid_response', response.status);
  }
};

const parse = <T>(provider: string, schema: z.ZodType<T>, response: HttpResponse): T => {
  const parsed = schema.safeParse(readJson(provider, response));
  if (!parsed.success) throw new UpstreamError(provider, 'invalid_response', response.status);
  return parsed.data;
};

/** Los motivos se escriben aquí, en lenguaje claro: del proveedor solo se lee un código, nunca su texto (puede traer datos o secretos). */
const SHIPMENT_REASONS: Readonly<Record<string, string>> = {
  no_coverage: 'La transportadora no tiene cobertura para esta dirección.',
  invalid_data: 'Faltan datos del envío. Revisa la dirección y el teléfono del cliente.',
};
const SHIPMENT_REASON_DEFAULT = 'La transportadora no pudo crear la guía. Revisa los datos del envío e inténtalo de nuevo.';

const INVOICE_REASONS: Readonly<Record<string, string>> = {
  missing_fiscal_data: 'Faltan datos fiscales del comprador o del negocio. Complétalos y reintenta.',
  invalid_resolution: 'La resolución de facturación del negocio no está vigente. Revísala con tu proveedor.',
  duplicated_document: 'El proveedor ya tiene un documento con estos datos. Revisa la factura en su plataforma.',
};
const INVOICE_REASON_DEFAULT = 'El proveedor rechazó la factura. Revisa los datos fiscales e inténtalo de nuevo.';

const codeOf = (response: HttpResponse): string => {
  try {
    const parsed = z.object({ code: z.string().max(80) }).safeParse(response.json());
    return parsed.success ? parsed.data.code : '';
  } catch {
    return '';
  }
};

// ---- Transportadoras: protocolo genérico de SalePilot (no hay documentación oficial pública de cada una) ----

const carrierShipmentResponse = z.object({ trackingNumber: z.string().min(1).max(100), trackingUrl: z.string().max(2048).nullish() });

const carrierAuth = (secrets: ProviderSecrets): Record<string, string> => {
  if (secrets.kind !== 'carrier') throw new UpstreamError('Transportadora', 'invalid_response');
  return { authorization: basic(secrets.identifier, secrets.secret), ...(secrets.accountCode === null ? {} : { 'x-account-code': secrets.accountCode }) };
};

/**
 * Transportadoras por el cliente HTTP único. **El protocolo es el genérico de SalePilot** (`GET /account`, `POST /shipments`): ninguna
 * transportadora publica documentación oficial; cada una necesitará un adaptador propio cuando se tenga su manual. Implementado, sin validar
 * contra el proveedor.
 */
const createCarrierGateway = (options: ProviderGatewayOptions) => {
  const base = (carrier: CarrierProvider): string => {
    const url = options.carrierUrls[carrier];
    if (!url) throw new UpstreamError(carrier, 'network');
    return trimSlash(url);
  };
  return {
    verify: async (carrier: CarrierProvider, secrets: ProviderSecrets): Promise<'valid' | 'rejected'> => {
      const response = await options.http.request({ method: 'GET', url: `${base(carrier)}/account`, headers: carrierAuth(secrets) });
      failIfProviderDown(carrier, response);
      return response.ok ? 'valid' : 'rejected';
    },
    create: async (carrier: CarrierProvider, secrets: ProviderSecrets, request: ShipmentRequest): Promise<ShipmentResult> => {
      // Un POST no se reintenta: repetirlo podría crear dos guías.
      const response = await options.http.request({
        method: 'POST',
        url: `${base(carrier)}/shipments`,
        headers: { ...carrierAuth(secrets), 'content-type': 'application/json' },
        body: JSON.stringify(request),
      });
      failIfProviderDown(carrier, response);
      if (response.status === 401 || response.status === 403) return { kind: 'auth_failed' };
      if (!response.ok) return { kind: 'rejected', reason: SHIPMENT_REASONS[codeOf(response)] ?? SHIPMENT_REASON_DEFAULT };
      const data = parse(carrier, carrierShipmentResponse, response);
      return { kind: 'created', trackingNumber: data.trackingNumber, trackingUrl: httpsOrNull(data.trackingUrl) };
    },
  };
};

// ---- Alegra ----

const alegraInvoiceResponse = z.object({ id: z.union([z.string(), z.number()]), numberTemplate: z.object({ fullNumber: z.string().max(100).nullish() }).nullish(), pdf: z.string().max(2048).nullish() });

const alegraAuth = (secrets: ProviderSecrets): string => {
  if (secrets.kind !== 'alegra') throw new UpstreamError('Alegra', 'invalid_response');
  return basic(secrets.email, secrets.token);
};

/**
 * Alegra: autenticación básica con el correo y el token de API (confirmado en su documentación oficial). Validar con `GET /company`. La
 * factura se envía con los datos del pedido; el mapeo fiscal completo (cliente con identificación, impuestos por línea) se completa con la
 * cuenta real. Implementado, sin validar contra el proveedor.
 */
const createAlegraGateway = (options: ProviderGatewayOptions) => {
  const base = trimSlash(options.alegraUrl);
  return {
    verify: async (secrets: ProviderSecrets): Promise<'valid' | 'rejected'> => {
      const response = await options.http.request({ method: 'GET', url: `${base}/company`, headers: { authorization: alegraAuth(secrets) } });
      failIfProviderDown('Alegra', response);
      return response.ok ? 'valid' : 'rejected';
    },
    issue: async (secrets: ProviderSecrets, request: InvoiceRequest): Promise<InvoiceResult> => {
      if (!addsUp(request)) return { kind: 'rejected', reason: TOTAL_MISMATCH_REASON };
      const date = invoiceDate(request.issuedAt);
      const response = await options.http.request({
        method: 'POST',
        url: `${base}/invoices`,
        headers: { authorization: alegraAuth(secrets), 'content-type': 'application/json' },
        body: JSON.stringify({
          date,
          dueDate: date,
          observations: `Pedido ${request.reference}`,
          client: { name: request.buyer.name, phonePrimary: request.buyer.phone, address: { address: request.buyer.address.line, city: request.buyer.address.city, department: request.buyer.address.department } },
          items: invoiceLines(request).map((line) => ({ name: line.name, price: line.priceCop, quantity: line.quantity })),
          stamp: { generateStamp: options.stampInvoices },
        }),
      });
      failIfProviderDown('Alegra', response);
      if (response.status === 401 || response.status === 403) return { kind: 'auth_failed' };
      if (!response.ok) return { kind: 'rejected', reason: INVOICE_REASONS[codeOf(response)] ?? INVOICE_REASON_DEFAULT };
      const data = parse('Alegra', alegraInvoiceResponse, response);
      const number = data.numberTemplate?.fullNumber ?? null;
      // Sin timbrado es un borrador, tenga o no número.
      return { kind: number !== null && options.stampInvoices ? 'issued' : 'pending', number, documentUrl: httpsOrNull(data.pdf) };
    },
  };
};

// ---- Siigo ----

const siigoAuthResponse = z.object({ access_token: z.string().min(1) });
const siigoInvoiceResponse = z.object({
  name: z.string().max(100).nullish(),
  public_url: z.string().max(2048).nullish(),
  stamp: z.object({ status: z.string().max(40).nullish() }).nullish(),
});

/**
 * Siigo: `POST /auth` con `username` y `access_key` entrega un token de 24 horas; cada petición lleva `Authorization` y el `Partner-Id` de
 * SalePilot (único para todos los negocios); las creaciones llevan `Idempotency-Key`. La factura se envía con `stamp.send: true` y el estado de la DIAN
 * decide `issued`, `pending` o `rejected`. El mapeo fiscal completo (tipo de documento, vendedor, cliente con identificación, códigos de
 * producto) depende de la cuenta real. Implementado, sin validar contra el proveedor.
 */
const createSiigoGateway = (options: ProviderGatewayOptions) => {
  const base = trimSlash(options.siigoUrl);
  const partnerId = (): string => {
    if (!options.siigoPartnerId) throw new UpstreamError('Siigo', 'network');
    return options.siigoPartnerId;
  };
  /** Token de la cuenta del negocio, o `null` si Siigo no reconoce usuario y llave. */
  const token = async (secrets: ProviderSecrets): Promise<string | null> => {
    if (secrets.kind !== 'siigo') throw new UpstreamError('Siigo', 'invalid_response');
    const response = await options.http.request({
      method: 'POST',
      url: `${base}/auth`,
      headers: { 'content-type': 'application/json', 'partner-id': partnerId() },
      body: JSON.stringify({ username: secrets.username, access_key: secrets.accessKey }),
      // Autenticarse no tiene efectos: repetirlo es seguro.
      idempotent: true,
    });
    failIfProviderDown('Siigo', response);
    if (!response.ok) return null;
    return parse('Siigo', siigoAuthResponse, response).access_token;
  };
  return {
    verify: async (secrets: ProviderSecrets): Promise<'valid' | 'rejected'> => ((await token(secrets)) === null ? 'rejected' : 'valid'),
    issue: async (secrets: ProviderSecrets, request: InvoiceRequest): Promise<InvoiceResult> => {
      if (!addsUp(request)) return { kind: 'rejected', reason: TOTAL_MISMATCH_REASON };
      const bearer = await token(secrets);
      if (bearer === null) return { kind: 'auth_failed' };
      const response = await options.http.request({
        method: 'POST',
        url: `${base}/v1/invoices`,
        headers: { authorization: bearer, 'partner-id': partnerId(), 'idempotency-key': request.idempotencyKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          date: invoiceDate(request.issuedAt),
          customer: { name: request.buyer.name, phone: request.buyer.phone, address: request.buyer.address },
          items: invoiceLines(request).map((line) => ({ description: line.name, quantity: line.quantity, price: line.priceCop })),
          observations: `Pedido ${request.reference}`,
          // Idempotente por intento: un reintento por corte de red no duplica el documento.
          stamp: { send: options.stampInvoices },
        }),
        idempotent: true,
      });
      failIfProviderDown('Siigo', response);
      if (response.status === 401 || response.status === 403) return { kind: 'auth_failed' };
      if (!response.ok) return { kind: 'rejected', reason: INVOICE_REASONS[codeOf(response)] ?? INVOICE_REASON_DEFAULT };
      const data = parse('Siigo', siigoInvoiceResponse, response);
      const status = (data.stamp?.status ?? '').toLowerCase();
      if (status === 'rejected') return { kind: 'rejected', reason: INVOICE_REASON_DEFAULT };
      return { kind: status === 'accepted' && options.stampInvoices ? 'issued' : 'pending', number: data.name ?? null, documentUrl: httpsOrNull(data.public_url) };
    },
  };
};

export const createProviderGateways = (options: ProviderGatewayOptions): ProviderGateways => {
  const carrier = createCarrierGateway(options);
  const alegra = createAlegraGateway(options);
  const siigo = createSiigoGateway(options);
  const isCarrierProvider = (provider: CarrierProvider | InvoiceProvider): provider is CarrierProvider => provider !== 'siigo' && provider !== 'alegra';
  return {
    verify: (provider, secrets) => (isCarrierProvider(provider) ? carrier.verify(provider, secrets) : provider === 'alegra' ? alegra.verify(secrets) : siigo.verify(secrets)),
    createShipment: (provider, secrets, request) => carrier.create(provider, secrets, request),
    issueInvoice: (provider, secrets, request) => (provider === 'alegra' ? alegra.issue(secrets, request) : siigo.issue(secrets, request)),
  };
};
