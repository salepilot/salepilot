import { createHash, randomBytes } from 'node:crypto';
import { AppError, channelProviderError, forbidden, notFound, validationFailed } from '../../../shared/errors.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { newId } from '../../../shared/ids.js';
import { CHANNEL_NAME_MAX, CHANNEL_NAME_MIN, CONNECT_SESSION_TTL_MINUTES, isMetaChannel, toChannelView } from '../domain/rules.js';
import type { ChannelConnectErrorCode, ChannelRecord, ChannelStatus, ChannelType, ChannelView } from '../domain/types.js';
import { ProviderRejected, ProviderUnavailable, type ChannelProvider, type ChannelStore, type Clock, type ConnectSessionStore, type WriteGate } from './ports.js';

export interface ChannelDeps {
  channels: ChannelStore;
  sessions: ConnectSessionStore;
  provider: ChannelProvider;
  cipher: FieldCipher;
  gate: WriteGate;
  clock: Clock;
}

export interface ChannelActor {
  tenantId: string;
  userId: string;
}

/** Nombre estable del campo cifrado: cambiarlo deja ilegibles los tokens guardados. */
export const TOKEN_FIELD = 'meta.accessToken';

export const hashState = (state: string): string => createHash('sha256').update(state).digest('hex');

export const listChannels = async (
  deps: ChannelDeps,
  tenantId: string,
  input: { limit?: number | undefined; cursor?: string | undefined },
): Promise<{ items: ChannelView[]; nextCursor: string | null }> => {
  const page = await deps.channels.list(tenantId, {
    limit: Math.min(Math.max(input.limit ?? 20, 1), 100),
    ...(input.cursor ? { cursor: input.cursor } : {}),
  });
  return { items: page.items.map(toChannelView), nextCursor: page.next };
};

// ---------------------------------------------------------------------------
// Conexión
// ---------------------------------------------------------------------------

/**
 * Crea la sesión de conexión y devuelve la dirección de autorización de Meta. El cupo y la función del plan se miran aquí;
 * reconectar un canal existente no gasta cupo. El `state` es aleatorio, de un solo uso, vence a los 10 minutos y queda
 * ligado al negocio y a la persona; en la base solo se guarda su hash.
 */
export const createConnectSession = async (
  deps: ChannelDeps,
  actor: ChannelActor,
  input: { type: ChannelType; name: string; reconnectChannelId?: string | undefined },
): Promise<{ authorizationUrl: string; binding: string }> => {
  const name = input.name.trim();
  if (name.length < CHANNEL_NAME_MIN || name.length > CHANNEL_NAME_MAX) {
    throw validationFailed([{ field: 'name', error: `Escribe un nombre de ${CHANNEL_NAME_MIN} a ${CHANNEL_NAME_MAX} caracteres.` }]);
  }
  if (!isMetaChannel(input.type)) {
    throw validationFailed([{ field: 'type', error: 'El chat de la tienda no se conecta: se crea con la tienda.' }]);
  }
  const type = input.type;

  if (input.reconnectChannelId !== undefined) {
    await deps.gate.requireWritable(actor.tenantId);
    const existing = await deps.channels.find(actor.tenantId, input.reconnectChannelId);
    if (!existing) throw notFound();
    if (existing.type !== type) throw validationFailed([{ field: 'type', error: 'El tipo no coincide con el del canal que se reconecta.' }]);
  } else {
    if (type === 'instagram') await deps.gate.requireFeature(actor.tenantId, 'channels.instagram');
    await deps.gate.requireWithinLimit(actor.tenantId, 'channels', await deps.channels.countQuota(actor.tenantId));
  }
  if (!deps.provider.isConfigured()) throw channelProviderError();

  const now = deps.clock.now();
  const state = randomBytes(32).toString('base64url');
  const binding = randomBytes(32).toString('base64url');
  await deps.sessions.save(
    {
      stateHash: hashState(state),
      tenantId: actor.tenantId,
      userId: actor.userId,
      type,
      name,
      reconnectChannelId: input.reconnectChannelId ?? null,
      bindingHash: hashState(binding),
      expiresAt: new Date(now.getTime() + CONNECT_SESSION_TTL_MINUTES * 60_000),
    },
    now,
  );
  return { authorizationUrl: deps.provider.authorizationUrl(type, state), binding };
};

export type ConnectOutcome = { kind: 'connected'; channelId: string } | { kind: 'failed'; code: ChannelConnectErrorCode };

const failed = (code: ChannelConnectErrorCode): ConnectOutcome => ({ kind: 'failed', code });

/**
 * Retorno de Meta. Orden: el `state` se consume primero (un solo uso, también si el flujo falla), luego que vuelva el mismo
 * navegador que empezó (si no, quien comparta su enlace podría quedarse con la cuenta de otra persona), luego el error del
 * proveedor, el código, la cuenta y el cupo. Todo fallo termina en un código cerrado: la dirección de retorno nunca
 * lleva mensajes del proveedor ni datos de la persona.
 */
export const completeConnect = async (
  deps: ChannelDeps,
  input: { code: string | undefined; state: string | undefined; providerError: string | undefined; binding: string | undefined },
): Promise<ConnectOutcome> => {
  if (!input.state) return failed('state_mismatch');
  const session = await deps.sessions.consume(hashState(input.state));
  if (!session) return failed('state_mismatch');
  if (input.binding === undefined || session.bindingHash !== hashState(input.binding)) return failed('state_mismatch');
  const now = deps.clock.now();
  if (session.expiresAt.getTime() <= now.getTime()) return failed('session_expired');
  if (input.providerError !== undefined || !input.code) return failed('access_denied');

  try {
    const personToken = await deps.provider.exchangeCode(input.code);
    const account = await deps.provider.discoverAccount(session.type, personToken);
    if (!account) return failed('access_denied');

    const existingByAccount = await deps.channels.findByExternalId(account.externalId);
    if (existingByAccount && existingByAccount.tenantId !== session.tenantId) return failed('access_denied');

    // Reconexión (explícita, o la misma cuenta ya conectada en este negocio): renueva el token sin gastar cupo.
    const reconnectId = session.reconnectChannelId ?? existingByAccount?.id ?? null;
    if (reconnectId !== null) {
      const channel = await deps.channels.find(session.tenantId, reconnectId);
      if (!channel || channel.type !== session.type) return failed('state_mismatch');
      if (channel.externalId !== null && channel.externalId !== account.externalId) return failed('access_denied');
      await deps.gate.requireWritable(session.tenantId);
      await deps.provider.subscribe(session.type, account);
      const renewed = await deps.channels.renew(
        session.tenantId,
        channel.id,
        {
          sealedToken: deps.cipher.encrypt({ tenantId: session.tenantId, field: TOKEN_FIELD }, account.accessToken),
          phoneNumber: account.phoneNumber,
          accountLabel: account.accountLabel,
          sendId: account.sendId,
          subscribeId: account.subscribeId,
          connectedBy: session.userId,
        },
        now,
      );
      return renewed ? { kind: 'connected', channelId: renewed.id } : failed('state_mismatch');
    }

    // Canal nuevo: el cupo y la función se vuelven a comprobar (el plan pudo cambiar o llegar otra sesión a la vez).
    if (session.type === 'instagram') await deps.gate.requireFeature(session.tenantId, 'channels.instagram');
    await deps.gate.requireWithinLimit(session.tenantId, 'channels', await deps.channels.countQuota(session.tenantId));
    await deps.provider.subscribe(session.type, account);
    const record: ChannelRecord = {
      id: newId('chn'),
      tenantId: session.tenantId,
      type: session.type,
      name: session.name,
      status: 'connected',
      statusReason: null,
      externalId: account.externalId,
      sendId: account.sendId,
      subscribeId: account.subscribeId,
      phoneNumber: account.phoneNumber,
      accountLabel: account.accountLabel,
      sealedToken: deps.cipher.encrypt({ tenantId: session.tenantId, field: TOKEN_FIELD }, account.accessToken),
      connectedBy: session.userId,
      lastSyncAt: now,
      createdAt: now,
      updatedAt: now,
    };
    return (await deps.channels.insert(record)) === 'created' ? { kind: 'connected', channelId: record.id } : failed('access_denied');
  } catch (error) {
    if (error instanceof ProviderRejected) return failed('access_denied');
    if (error instanceof ProviderUnavailable) return failed('provider_unavailable');
    // 402 del plan (cupo, función o prueba vencida): el panel lo muestra como «tu plan no permite más canales».
    if (error instanceof AppError && error.statusCode === 402) return failed('plan_limit_reached');
    // Sin llave de cifrado o con la base caída: el canal no quedó conectado y no se dice nada más.
    return failed('provider_unavailable');
  }
};

// ---------------------------------------------------------------------------
// Ajustes y baja
// ---------------------------------------------------------------------------

const requireChannel = async (deps: ChannelDeps, tenantId: string, id: string): Promise<ChannelRecord> => {
  const found = await deps.channels.find(tenantId, id);
  if (!found) throw notFound();
  return found;
};

/**
 * Pausar (`disconnected`) y reanudar (`connected`) lo decide una persona; `needs_attention` solo lo pone el sistema cuando
 * Meta rechaza el token o un permiso, y se sale de él reconectando (no basta con marcarlo como conectado).
 */
export const updateChannel = async (
  deps: ChannelDeps,
  actor: ChannelActor,
  id: string,
  input: { status?: ChannelStatus | undefined },
): Promise<ChannelView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const channel = await requireChannel(deps, actor.tenantId, id);
  if (input.status === undefined || input.status === channel.status) return toChannelView(channel);
  if (input.status === 'needs_attention') {
    throw validationFailed([{ field: 'status', error: 'Este estado lo pone el sistema cuando el proveedor pide atención.' }]);
  }
  if (input.status === 'connected' && channel.status === 'needs_attention') {
    throw validationFailed([{ field: 'status', error: 'Reconecta el canal para volver a autorizarlo.' }]);
  }
  if (input.status === 'connected' && channel.type !== 'webchat' && channel.sealedToken === null) {
    throw validationFailed([{ field: 'status', error: 'Este canal no tiene una autorización vigente. Reconéctalo.' }]);
  }
  const updated = await deps.channels.update(actor.tenantId, id, { status: input.status, statusReason: null }, deps.clock.now());
  if (!updated) throw notFound();
  return toChannelView(updated);
};

/** Quita el canal y deja de recibir sus eventos (mejor esfuerzo). Las conversaciones existentes se conservan. */
export const deleteChannel = async (deps: ChannelDeps, actor: ChannelActor, id: string): Promise<void> => {
  await deps.gate.requireWritable(actor.tenantId);
  const channel = await requireChannel(deps, actor.tenantId, id);
  if (channel.type === 'webchat') throw forbidden();
  const removed = await deps.channels.remove(actor.tenantId, id);
  if (!removed) throw notFound();
  if (removed.sealedToken !== null && removed.subscribeId !== null && isMetaChannel(removed.type)) {
    try {
      const token = deps.cipher.decrypt({ tenantId: actor.tenantId, field: TOKEN_FIELD }, removed.sealedToken);
      await deps.provider.unsubscribe(removed.type, removed.subscribeId, token);
    } catch {
      // Sin llave o sin respuesta de Meta: el canal ya no existe aquí y sus eventos se descartan por no tener dueño.
    }
  }
};
