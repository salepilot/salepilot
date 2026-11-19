import type { ChannelRecord, ChannelStatus, ChannelStatusReason, ChannelType, ConnectSessionRecord, DiscoveredAccount, MetaChannelType } from '../domain/types.js';

export interface Clock {
  now(): Date;
}

export interface Page<T> {
  items: T[];
  next: string | null;
}

export interface ChannelPatch {
  name?: string;
  status?: ChannelStatus;
  statusReason?: ChannelStatusReason | null;
  lastSyncAt?: Date | null;
}

/** Datos con que se renueva un canal al reconectarlo. */
export interface ChannelRenewal {
  sealedToken: string;
  phoneNumber: string | null;
  accountLabel: string | null;
  sendId: string;
  subscribeId: string;
  connectedBy: string;
}

/** Canales de cada negocio. Toda consulta lleva `tenantId`, salvo `findByExternalId`: es la que resuelve el negocio desde el webhook. */
export interface ChannelStore {
  insert(record: ChannelRecord): Promise<'created' | 'duplicate'>;
  find(tenantId: string, id: string): Promise<ChannelRecord | null>;
  list(tenantId: string, query: { limit: number; cursor?: string }): Promise<Page<ChannelRecord>>;
  /** Canales que gastan cupo del plan (el webchat nace con la tienda y no cuenta). */
  countQuota(tenantId: string): Promise<number>;
  /** Un canal de ese tipo para enviar cuando la conversación no recuerda cuál fue. */
  findFirstOfType(tenantId: string, type: ChannelType): Promise<ChannelRecord | null>;
  /** Índice único global: un mismo número o página no se conecta a dos negocios. */
  findByExternalId(externalId: string): Promise<ChannelRecord | null>;
  update(tenantId: string, id: string, patch: ChannelPatch, now: Date): Promise<ChannelRecord | null>;
  /** Marca el canal con el motivo, solo si seguía conectado (un fallo no pisa una pausa decidida por una persona). */
  flagAttention(tenantId: string, id: string, reason: ChannelStatusReason, now: Date): Promise<void>;
  /** Reconexión: renueva el token y deja el canal conectado. */
  renew(tenantId: string, id: string, renewal: ChannelRenewal, now: Date): Promise<ChannelRecord | null>;
  remove(tenantId: string, id: string): Promise<ChannelRecord | null>;
}

export interface ConnectSessionStore {
  save(record: ConnectSessionRecord, now: Date): Promise<void>;
  /** Un solo uso: la lee y la borra, aunque haya vencido (así se distingue «venció» de «nunca existió»). */
  consume(stateHash: string): Promise<ConnectSessionRecord | null>;
}

/** El proveedor rechazó el código o la cuenta (la persona canceló, el código ya se usó…). */
export class ProviderRejected extends Error {
  constructor() {
    super('El proveedor rechazó la solicitud.');
    this.name = 'ProviderRejected';
  }
}

/** El proveedor no respondió o falló (red, tiempo, 5xx). */
export class ProviderUnavailable extends Error {
  constructor() {
    super('El proveedor no está disponible.');
    this.name = 'ProviderUnavailable';
  }
}

/** Conexión con Meta: autorización, cuenta elegida y suscripción a eventos. Implementada, sin validar contra el proveedor. */
export interface ChannelProvider {
  /** `false` si faltan las credenciales de la app: la conexión responde 502 en lugar de simularse. */
  isConfigured(): boolean;
  authorizationUrl(type: MetaChannelType, state: string): string;
  /** Cambia el código por el token de la persona. */
  exchangeCode(code: string): Promise<string>;
  /** La cuenta (número, página o Instagram) que la persona autorizó; `null` si no autorizó ninguna. */
  discoverAccount(type: MetaChannelType, accessToken: string): Promise<DiscoveredAccount | null>;
  subscribe(type: MetaChannelType, account: DiscoveredAccount): Promise<void>;
  /** Mejor esfuerzo al eliminar un canal: deja de recibir eventos. Nunca lanza. */
  unsubscribe(type: MetaChannelType, subscribeId: string, accessToken: string): Promise<void>;
}

export interface WriteGate {
  requireWritable(tenantId: string): Promise<void>;
  requireFeature(tenantId: string, feature: 'channels.instagram'): Promise<void>;
  requireWithinLimit(tenantId: string, key: 'channels', currentUsage: number): Promise<void>;
}
