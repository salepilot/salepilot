import type { FieldCipher } from '../../../shared/crypto/fieldCipher.js';
import { INBOUND_MEDIA_MAX_BYTES } from '../../../shared/media.js';
import { cleanProfileName } from '../domain/rules.js';
import type { ChannelRecord, MetaChannelType } from '../domain/types.js';
import type { MessageTransport } from './outbound.js';
import type { ChannelStore } from './ports.js';
import { TOKEN_FIELD } from './useCases.js';

/** Lo que hace falta de un mensaje entrante además del texto: el archivo y el nombre del perfil. Todo es de mejor esfuerzo. */
export interface InboundExtrasDeps {
  channels: ChannelStore;
  transport: Pick<MessageTransport, 'downloadMedia' | 'fetchProfileName'>;
  cipher: FieldCipher;
}

/** Token del canal si está conectado y se puede abrir; `null` en cualquier otro caso (pausado, en atención, sin cifrado). */
const tokenOf = (deps: InboundExtrasDeps, channel: ChannelRecord): string | null => {
  if (channel.status !== 'connected' || channel.sealedToken === null) return null;
  try {
    return deps.cipher.decrypt({ tenantId: channel.tenantId, field: TOKEN_FIELD }, channel.sealedToken);
  } catch {
    return null;
  }
};

/**
 * Descarga el adjunto con el token del canal. Devuelve `null` ante cualquier fallo (el mensaje ya se guarda sin archivo: un
 * adjunto que no baja nunca pierde la conversación). El tope de tamaño lo corta el cliente HTTP sin cargar el archivo entero.
 */
export const loadAttachment = async (
  deps: InboundExtrasDeps,
  tenantId: string,
  channelId: string,
  type: MetaChannelType,
  ref: string,
): Promise<Uint8Array | null> => {
  const channel = await deps.channels.find(tenantId, channelId);
  if (channel === null) return null;
  const accessToken = tokenOf(deps, channel);
  if (accessToken === null) return null;
  try {
    return (await deps.transport.downloadMedia({ type, accessToken, ref, maxBytes: INBOUND_MEDIA_MAX_BYTES })).bytes;
  } catch {
    return null;
  }
};

/** Nombre del perfil de una persona nueva de Messenger o Instagram. Una sola llamada; si falla, el contacto lleva el nombre genérico. */
export const lookupProfileName = async (
  deps: InboundExtrasDeps,
  tenantId: string,
  channelId: string,
  type: 'messenger' | 'instagram',
  personId: string,
): Promise<string | null> => {
  const channel = await deps.channels.find(tenantId, channelId);
  if (channel === null) return null;
  const accessToken = tokenOf(deps, channel);
  if (accessToken === null) return null;
  try {
    return cleanProfileName(await deps.transport.fetchProfileName({ type, accessToken, personId }));
  } catch {
    return null;
  }
};
