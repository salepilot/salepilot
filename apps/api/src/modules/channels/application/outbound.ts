import { DeliveryError } from '../../../shared/delivery.js';
import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { failureCodeOfMeta, isMetaChannel, isPermissionRevoked, isTokenExpired } from '../domain/rules.js';
import type { ChannelType, MetaChannelType } from '../domain/types.js';
import { ProviderUnavailable, type ChannelStore, type Clock } from './ports.js';
import { TOKEN_FIELD } from './useCases.js';

/** Meta recibió la petición y la rechazó (4xx): `metaCode` es el código de su error, si lo trae. */
export class SendRejected extends Error {
  readonly metaCode: number | null;

  constructor(metaCode: number | null) {
    super('El proveedor rechazó el mensaje.');
    this.name = 'SendRejected';
    this.metaCode = metaCode;
  }
}

/** Archivo que Meta tiene guardado para un mensaje entrante. */
export interface DownloadedMedia {
  bytes: Uint8Array;
}

export interface MessageTransport {
  /** Un solo intento: un POST sin clave de idempotencia no se reintenta (repetirlo podría enviar dos veces). */
  send(input: { type: MetaChannelType; sendId: string; accessToken: string; recipient: string; text: string }): Promise<{ providerMessageId: string }>;
  /**
   * Descarga un adjunto entrante. En WhatsApp `ref` es el id del archivo (Meta responde su dirección y se descarga con el token);
   * en Messenger e Instagram es la dirección que trae el evento. Lanza si el archivo supera `maxBytes`, si la dirección no es de
   * Meta o si Meta falla.
   */
  downloadMedia(input: { type: MetaChannelType; accessToken: string; ref: string; maxBytes: number }): Promise<DownloadedMedia>;
  /** Nombre del perfil de una persona de Messenger o Instagram; `null` si Meta no lo entrega. */
  fetchProfileName(input: { type: 'messenger' | 'instagram'; accessToken: string; personId: string }): Promise<string | null>;
}

export interface OutboundDeps {
  channels: ChannelStore;
  transport: MessageTransport;
  cipher: FieldCipher;
  clock: Clock;
}

export interface OutboundRequest {
  tenantId: string;
  channelType: ChannelType;
  /** Canal por el que entró la conversación; `null` en conversaciones anteriores a la conexión de canales. */
  channelId: string | null;
  /** Teléfono E.164 en WhatsApp; en Messenger e Instagram, el identificador de la persona con prefijo. */
  recipient: string;
  text: string;
}

export interface OutboundResult {
  /** WhatsApp confirma `sent`, `delivered` y `read` por el webhook; Messenger e Instagram solo confirman la recepción. */
  status: 'pending' | 'sent';
  providerMessageId: string;
}

const recipientOf = (type: MetaChannelType, key: string): string => (type === 'whatsapp' ? key.replace(/\D/g, '') : key.replace(/^(fb|ig):/, ''));

/**
 * Envía un mensaje de una persona del equipo por el canal de la conversación. Si el canal falta, está en pausa, necesita
 * atención o Meta lo rechaza, lanza `DeliveryError` con un código estable y el mensaje queda `failed` sin perderse. Un
 * token vencido o un permiso revocado pasan el canal a `needs_attention` (las conversaciones se conservan).
 */
export const sendThroughChannel = async (deps: OutboundDeps, request: OutboundRequest): Promise<OutboundResult> => {
  if (!isMetaChannel(request.channelType)) throw new DeliveryError('provider_error');
  const type = request.channelType;
  const channel = request.channelId !== null ? await deps.channels.find(request.tenantId, request.channelId) : await deps.channels.findFirstOfType(request.tenantId, type);
  if (channel === null) throw new DeliveryError('channel_not_found');
  if (channel.type !== type || channel.sealedToken === null || channel.sendId === null) throw new DeliveryError('provider_error');
  if (channel.status === 'disconnected') throw new DeliveryError('channel_disconnected');
  if (channel.status === 'needs_attention') throw new DeliveryError(channel.statusReason ?? 'provider_error');

  let accessToken: string;
  try {
    accessToken = deps.cipher.decrypt({ tenantId: request.tenantId, field: TOKEN_FIELD }, channel.sealedToken);
  } catch {
    throw new DeliveryError('provider_error');
  }

  try {
    const sent = await deps.transport.send({ type, sendId: channel.sendId, accessToken, recipient: recipientOf(type, request.recipient), text: request.text });
    return { status: type === 'whatsapp' ? 'pending' : 'sent', providerMessageId: sent.providerMessageId };
  } catch (error) {
    if (error instanceof SendRejected) {
      if (isTokenExpired(error.metaCode)) await deps.channels.flagAttention(request.tenantId, channel.id, 'token_expired', deps.clock.now());
      else if (isPermissionRevoked(error.metaCode)) await deps.channels.flagAttention(request.tenantId, channel.id, 'permission_revoked', deps.clock.now());
      throw new DeliveryError(failureCodeOfMeta(error.metaCode));
    }
    if (error instanceof ProviderUnavailable) throw new DeliveryError('provider_error');
    throw new DeliveryError('provider_error');
  }
};
