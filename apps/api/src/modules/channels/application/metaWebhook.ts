import { z } from 'zod';
import { AppError, ERROR_CODES, unauthenticated } from '../../../shared/errors.js';
import { channelTypeOfObject, e164Of, scopedContactKey, verifyMetaSignature, safeEqualText, failureCodeOfMeta } from '../domain/rules.js';
import type { ChannelType, MetaChannelType } from '../domain/types.js';
import { loadAttachment, lookupProfileName, type InboundExtrasDeps } from './inboundExtras.js';
import type { ChannelStore, Clock } from './ports.js';

export type InboundKind = 'text' | 'image' | 'audio' | 'video' | 'document' | 'location';

/** Archivo del mensaje entrante. `load` lo descarga con el token del canal y solo se llama si el mensaje es nuevo; `null` = no se pudo. */
export interface InboundAttachment {
  kind: 'image' | 'audio' | 'video' | 'document';
  load(): Promise<Uint8Array | null>;
}

/** Mensaje del cliente ya traducido al lenguaje de SalePilot. El módulo de conversaciones lo guarda. */
export interface InboundMessage {
  channelId: string;
  channelType: MetaChannelType;
  /** Teléfono E.164 en WhatsApp; en Messenger e Instagram, el identificador de la persona con prefijo (`fb:` o `ig:`). */
  contactKey: string;
  contactName: string;
  providerMessageId: string;
  text: string;
  type: InboundKind;
  receivedAt: Date;
  attachment?: InboundAttachment;
  /** Pide el nombre del perfil a Meta. Solo se llama si la persona es un contacto nuevo; un fallo deja el nombre genérico. */
  resolveName?: () => Promise<string | null>;
}

export type DeliveryUpdate = 'sent' | 'delivered' | 'read' | 'failed';

/** Quién guarda el mensaje entrante (módulo de conversaciones, conectado en `compose.ts`). Idempotente por `providerMessageId`. */
export interface InboundSink {
  receive(tenantId: string, message: InboundMessage): Promise<void>;
}

/** Quién actualiza el estado de entrega de un mensaje que enviamos. */
export interface DeliverySink {
  update(tenantId: string, providerMessageId: string, status: DeliveryUpdate, failureCode: string | null): Promise<void>;
  /** La persona leyó lo que enviamos hasta `watermark` (hora) o hasta el mensaje `mid`. */
  markRead(tenantId: string, receipt: ReadReceipt): Promise<void>;
}

export interface ReadReceipt {
  channelId: string;
  channelType: Exclude<MetaChannelType, 'whatsapp'>;
  contactKey: string;
  watermark: Date | null;
  mid: string | null;
}

export interface MetaWebhookDeps {
  channels: ChannelStore;
  inbound: InboundSink;
  delivery: DeliverySink;
  /** Archivos y nombre de perfil de los mensajes entrantes (mejor esfuerzo). */
  extras: InboundExtrasDeps;
  /** App Secret de Meta: firma cada evento. Sin él nada se acepta. */
  appSecret: string | undefined;
  verifyToken: string | undefined;
  clock: Clock;
}

export interface WebhookSummary {
  messages: number;
  statuses: number;
  /** Eventos de cuentas que no son de ningún negocio o de un tipo que no se atiende: se descartan sin guardar nada. */
  discarded: number;
}

/** Desafío de verificación que Meta envía al registrar el webhook. `null` = no coincide (403). */
export const answerChallenge = (
  deps: Pick<MetaWebhookDeps, 'verifyToken'>,
  query: { mode: string | undefined; token: string | undefined; challenge: string | undefined },
): string | null => {
  if (deps.verifyToken === undefined || query.mode !== 'subscribe' || query.token === undefined || query.challenge === undefined) return null;
  return safeEqualText(query.token, deps.verifyToken) ? query.challenge : null;
};

// ---- Formas de los eventos de Meta (solo lo que se usa; lo demás se ignora) ----

const envelope = z.object({ object: z.string(), entry: z.array(z.unknown()).max(100) });

const whatsappMedia = z.object({ id: z.string().min(1).max(200).optional(), caption: z.string().optional(), filename: z.string().optional() });
const whatsappMessage = z.object({
  id: z.string().min(1).max(200),
  from: z.string().min(1).max(40),
  timestamp: z.string().optional(),
  type: z.string(),
  text: z.object({ body: z.string() }).optional(),
  button: z.object({ text: z.string() }).optional(),
  interactive: z
    .object({ button_reply: z.object({ title: z.string() }).optional(), list_reply: z.object({ title: z.string() }).optional() })
    .optional(),
  image: whatsappMedia.optional(),
  video: whatsappMedia.optional(),
  document: whatsappMedia.optional(),
  audio: whatsappMedia.optional(),
  voice: whatsappMedia.optional(),
  sticker: whatsappMedia.optional(),
  location: z.object({ name: z.string().optional() }).optional(),
});
const whatsappStatus = z.object({
  id: z.string().min(1).max(200),
  status: z.string(),
  errors: z.array(z.object({ code: z.number().optional() })).optional(),
});
const whatsappEntry = z.object({
  changes: z
    .array(
      z.object({
        field: z.string(),
        value: z.object({
          metadata: z.object({ phone_number_id: z.string().min(1).max(100) }),
          contacts: z.array(z.object({ wa_id: z.string().optional(), profile: z.object({ name: z.string().optional() }).optional() })).optional(),
          messages: z.array(whatsappMessage).optional(),
          statuses: z.array(whatsappStatus).optional(),
        }),
      }),
    )
    .max(50),
});

const messagingEntry = z.object({
  id: z.string().min(1).max(100),
  messaging: z
    .array(
      z.object({
        sender: z.object({ id: z.string().min(1).max(100) }),
        timestamp: z.number().optional(),
        message: z
          .object({
            mid: z.string().min(1).max(300),
            text: z.string().optional(),
            is_echo: z.boolean().optional(),
            attachments: z.array(z.object({ type: z.string(), payload: z.object({ url: z.string().max(2000).optional() }).optional() })).optional(),
          })
          .optional(),
        delivery: z.object({ mids: z.array(z.string()).max(100).optional() }).optional(),
        read: z.object({ watermark: z.number().optional(), mid: z.string().min(1).max(300).optional() }).optional(),
      }),
    )
    .max(100)
    .optional(),
});

const PLACEHOLDER: Readonly<Record<Exclude<InboundKind, 'text'>, string>> = {
  image: 'Imagen recibida',
  audio: 'Audio recibido',
  video: 'Video recibido',
  document: 'Documento recibido',
  location: 'Ubicación recibida',
};

/** Hora del mensaje según Meta; si falta o es absurda (futuro lejano), la de recepción. */
const receivedAtOf = (seconds: number | null, clock: Clock): Date => {
  const now = clock.now();
  if (seconds === null || !Number.isFinite(seconds)) return now;
  const at = new Date(seconds * 1000);
  return at.getTime() > now.getTime() + 5 * 60_000 || at.getTime() < now.getTime() - 7 * 24 * 3_600_000 ? now : at;
};

type WhatsappMessage = z.infer<typeof whatsappMessage>;

interface Translated {
  kind: InboundKind;
  text: string;
  /** Id del archivo en Meta, si el mensaje trae uno. */
  mediaRef?: string;
}

const withRef = (kind: InboundKind, text: string, ref: string | undefined): Translated => (ref === undefined ? { kind, text } : { kind, text, mediaRef: ref });

const translateWhatsapp = (message: WhatsappMessage): Translated | null => {
  switch (message.type) {
    case 'text':
      return message.text ? { kind: 'text', text: message.text.body } : null;
    case 'button':
      return message.button ? { kind: 'text', text: message.button.text } : null;
    case 'interactive': {
      const title = message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title;
      return title === undefined ? null : { kind: 'text', text: title };
    }
    case 'image':
      return withRef('image', message.image?.caption ?? PLACEHOLDER.image, message.image?.id);
    case 'video':
      return withRef('video', message.video?.caption ?? PLACEHOLDER.video, message.video?.id);
    case 'document':
      return withRef('document', message.document?.caption ?? message.document?.filename ?? PLACEHOLDER.document, message.document?.id);
    case 'audio':
      return withRef('audio', PLACEHOLDER.audio, message.audio?.id);
    case 'voice':
      return withRef('audio', PLACEHOLDER.audio, message.voice?.id ?? message.audio?.id);
    case 'sticker':
      return withRef('image', PLACEHOLDER.image, message.sticker?.id);
    case 'location':
      return { kind: 'location', text: message.location?.name ?? PLACEHOLDER.location };
    default:
      // Reacciones, pedidos de catálogo, mensajes no admitidos: no son una conversación.
      return null;
  }
};

/** El archivo solo se descarga si el mensaje es nuevo: quien guarda llama `load` después de descartar el reintento de Meta. */
const attachmentOf = (
  deps: MetaWebhookDeps,
  channel: { id: string; tenantId: string; type: ChannelType },
  kind: InboundKind,
  ref: string | undefined,
): { attachment?: InboundAttachment } => {
  if (ref === undefined || kind === 'text' || kind === 'location' || channel.type === 'webchat') return {};
  const type: MetaChannelType = channel.type;
  return { attachment: { kind, load: () => loadAttachment(deps.extras, channel.tenantId, channel.id, type, ref) } };
};

const attachmentKind =(type: string): InboundKind => (type === 'image' || type === 'audio' || type === 'video' || type === 'location' ? type : 'document');

const DELIVERY_STATUSES: ReadonlySet<string> = new Set(['sent', 'delivered', 'read', 'failed']);
const isDeliveryUpdate = (value: string): value is DeliveryUpdate => DELIVERY_STATUSES.has(value);

/**
 * Procesa un evento de Meta. La firma (HMAC-SHA256 con el App Secret sobre el cuerpo crudo) se verifica antes de leer nada:
 * una firma inválida responde 401 y no escribe nada. El negocio sale del canal (`phone_number_id` o `page_id` por índice
 * único), nunca del cuerpo; una cuenta desconocida se descarta sin guardar ni registrar datos personales. Un fallo al guardar
 * se propaga (500) para que Meta reintente: el mensaje no se pierde y guardar es idempotente.
 */
export const handleMetaEvent = async (deps: MetaWebhookDeps, rawBody: Uint8Array, signature: string | undefined): Promise<WebhookSummary> => {
  if (deps.appSecret === undefined) throw new AppError(503, ERROR_CODES.unavailable, 'El servicio no está disponible por ahora.');
  if (!verifyMetaSignature(deps.appSecret, rawBody, signature)) throw unauthenticated();

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(rawBody).toString('utf8'));
  } catch {
    throw new AppError(400, ERROR_CODES.badRequest, 'El evento no se pudo procesar.');
  }
  const summary: WebhookSummary = { messages: 0, statuses: 0, discarded: 0 };
  const top = envelope.safeParse(parsed);
  if (!top.success) return summary;
  const expected = channelTypeOfObject(top.data.object);
  if (expected === null) return summary;

  for (const entry of top.data.entry) {
    if (expected === 'whatsapp') await handleWhatsappEntry(deps, entry, summary);
    else await handleMessagingEntry(deps, expected, entry, summary);
  }
  return summary;
};

const channelFor = async (deps: MetaWebhookDeps, externalId: string, type: ChannelType) => {
  const channel = await deps.channels.findByExternalId(externalId);
  return channel !== null && channel.type === type ? channel : null;
};

const handleWhatsappEntry = async (deps: MetaWebhookDeps, rawEntry: unknown, summary: WebhookSummary): Promise<void> => {
  const entry = whatsappEntry.safeParse(rawEntry);
  if (!entry.success) return;
  for (const change of entry.data.changes) {
    if (change.field !== 'messages') continue;
    const value = change.value;
    const channel = await channelFor(deps, value.metadata.phone_number_id, 'whatsapp');
    if (channel === null) {
      summary.discarded += 1;
      continue;
    }
    const names = new Map<string, string>();
    for (const contact of value.contacts ?? []) {
      if (contact.wa_id !== undefined && contact.profile?.name) names.set(contact.wa_id, contact.profile.name);
    }
    for (const message of value.messages ?? []) {
      const translated = translateWhatsapp(message);
      if (translated === null) continue;
      const phone = e164Of(message.from);
      await deps.inbound.receive(channel.tenantId, {
        channelId: channel.id,
        channelType: 'whatsapp',
        contactKey: phone,
        contactName: names.get(message.from) ?? phone,
        providerMessageId: message.id,
        text: translated.text,
        type: translated.kind,
        receivedAt: receivedAtOf(message.timestamp === undefined ? null : Number(message.timestamp), deps.clock),
        ...attachmentOf(deps, channel, translated.kind, translated.mediaRef),
      });
      summary.messages += 1;
    }
    for (const status of value.statuses ?? []) {
      if (!isDeliveryUpdate(status.status)) continue;
      const failure = status.status === 'failed' ? failureCodeOfMeta(status.errors?.[0]?.code ?? null) : null;
      await deps.delivery.update(channel.tenantId, status.id, status.status, failure);
      summary.statuses += 1;
    }
  }
};

const handleMessagingEntry = async (deps: MetaWebhookDeps, type: Exclude<MetaChannelType, 'whatsapp'>, rawEntry: unknown, summary: WebhookSummary): Promise<void> => {
  const entry = messagingEntry.safeParse(rawEntry);
  if (!entry.success) return;
  const channel = await channelFor(deps, entry.data.id, type);
  if (channel === null) {
    summary.discarded += 1;
    return;
  }
  for (const event of entry.data.messaging ?? []) {
    const message = event.message;
    if (message !== undefined && message.is_echo !== true) {
      const attachment = message.attachments?.[0];
      const kind: InboundKind = message.text !== undefined ? 'text' : attachment ? attachmentKind(attachment.type) : 'text';
      const text = message.text ?? (kind === 'text' ? null : PLACEHOLDER[kind]);
      if (text === null) continue;
      await deps.inbound.receive(channel.tenantId, {
        channelId: channel.id,
        channelType: type,
        contactKey: scopedContactKey(type, event.sender.id),
        // Meta no entrega el nombre en el evento: se pide el perfil una sola vez (contacto nuevo) y, si falla, queda este nombre.
        contactName: type === 'instagram' ? 'Cliente de Instagram' : 'Cliente de Messenger',
        providerMessageId: message.mid,
        text,
        type: kind,
        receivedAt: receivedAtOf(event.timestamp === undefined ? null : event.timestamp / 1000, deps.clock),
        ...attachmentOf(deps, channel, kind, attachment?.payload?.url),
        resolveName: () => lookupProfileName(deps.extras, channel.tenantId, channel.id, type, event.sender.id),
      });
      summary.messages += 1;
    }
    for (const mid of event.delivery?.mids ?? []) {
      await deps.delivery.update(channel.tenantId, mid, 'delivered', null);
      summary.statuses += 1;
    }
    const read = event.read;
    if (read !== undefined && (read.watermark !== undefined || read.mid !== undefined)) {
      await deps.delivery.markRead(channel.tenantId, {
        channelId: channel.id,
        channelType: type,
        contactKey: scopedContactKey(type, event.sender.id),
        watermark: read.watermark === undefined ? null : new Date(read.watermark),
        mid: read.mid ?? null,
      });
      summary.statuses += 1;
    }
  }
};
