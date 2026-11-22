import { z } from 'zod';
import type { components } from '@/shared/api';
import { previewAppearanceDocumentSchema, previewAppearanceSchema } from '@/shared/storefront-theme';
import { db } from '../db';

type StoreSettings = components['schemas']['StoreSettings'];
type StoreAppearanceDocument = components['schemas']['StoreAppearanceDocument'];
type PublicSettings = Pick<
  StoreSettings,
  | 'publishedAppearance'
  | 'legalData'
  | 'policies'
  | 'policiesVersion'
  | 'policiesUpdatedAt'
  | 'pqrChannelUrl'
  | 'termsUrl'
  | 'privacyUrl'
  | 'assistantEnabled'
  | 'assistantDisplayName'
  | 'assistantWelcomeMessage'
  | 'assistantChatStyle'
  | 'assistantAvatarUrl'
>;

/**
 * Captura de lo que el panel ya publicó. La tienda abre en otro host (`<slug>.<dominio>`) y cada origen
 * arranca su propia base simulada: sin esto, la pestaña de la tienda nunca se entera de lo que el panel
 * guardó y publicó. Solo existe en el mock; el servidor real entrega la configuración pública a todos los hosts.
 * Viaja en el fragmento (`#`) y no en la query: el navegador no lo envía al servidor, así una captura grande
 * (apariencia + políticas) no provoca un 431 por cabeceras demasiado largas. Nunca lleva el RUT, el borrador de
 * la apariencia ni datos de personas.
 */
export const STORE_SNAPSHOT_PARAM = 'mockstore';

/** La captura conserva también el documento OS 2.0 publicado: la tienda de otro host debe pintarlo. */
const snapshotAppearanceSchema = previewAppearanceSchema.extend({
  document: z
    .custom<StoreAppearanceDocument>((value) => previewAppearanceDocumentSchema.safeParse(value).success)
    .exactOptional(),
});

const snapshotSchema = z.object({
  // El mock no tiene CDN: las imágenes subidas viajan como `data:` dentro de la captura. Fuera del mock
  // la tienda sigue validando con `storeAppearanceSchema` y solo acepta http(s).
  publishedAppearance: snapshotAppearanceSchema,
  legalData: z.object({
    companyName: z.string(),
    nit: z.string(),
    address: z.string(),
    phone: z.string(),
    supportEmail: z.string(),
    taxRegime: z.enum(['no_responsible_iva', 'responsible_iva', 'simple_regime']).exactOptional(),
  }),
  policies: z.object({
    terms: z.string().exactOptional(),
    privacy: z.string().exactOptional(),
    shipping: z.string(),
    returns: z.string(),
    warranty: z.string(),
    rightOfWithdrawal: z.string(),
    paymentReversal: z.string().exactOptional(),
    pqr: z.string().exactOptional(),
  }),
  policiesVersion: z.number().int().positive().exactOptional(),
  policiesUpdatedAt: z.string().nullable().exactOptional(),
  pqrChannelUrl: z.string(),
  termsUrl: z.string(),
  privacyUrl: z.string(),
  assistantEnabled: z.boolean(),
  assistantDisplayName: z.string().nullable().exactOptional(),
  assistantWelcomeMessage: z.string().nullable().exactOptional(),
  assistantChatStyle: z.enum(['classic', 'modern']).exactOptional(),
  assistantAvatarUrl: z.string().nullable().exactOptional(),
});

type StoreSnapshot = z.infer<typeof snapshotSchema>;

const toBase64Url = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (value: string): string => {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
};

/** Lo público de la tienda tal como está en el panel ahora mismo, listo para ir en la URL. */
export const buildStoreSnapshot = (settings: PublicSettings): string => {
  const { companyName, nit, address, phone, supportEmail, taxRegime } = settings.legalData;
  // Un documento inválido no debe tirar la captura completa: se omite y la tienda conserva su camino legado.
  const { document, ...withoutDocument } = settings.publishedAppearance;
  const publishedAppearance =
    document === undefined || previewAppearanceDocumentSchema.safeParse(document).success ? settings.publishedAppearance : withoutDocument;
  const snapshot: StoreSnapshot = {
    publishedAppearance,
    legalData: { companyName, nit, address, phone, supportEmail, ...(taxRegime ? { taxRegime } : {}) },
    policies: settings.policies,
    ...(settings.policiesVersion !== undefined ? { policiesVersion: settings.policiesVersion } : {}),
    ...(settings.policiesUpdatedAt !== undefined ? { policiesUpdatedAt: settings.policiesUpdatedAt } : {}),
    pqrChannelUrl: settings.pqrChannelUrl,
    termsUrl: settings.termsUrl,
    privacyUrl: settings.privacyUrl,
    assistantEnabled: settings.assistantEnabled,
    assistantDisplayName: settings.assistantDisplayName ?? null,
    assistantWelcomeMessage: settings.assistantWelcomeMessage ?? null,
    assistantChatStyle: settings.assistantChatStyle ?? 'classic',
    assistantAvatarUrl: settings.assistantAvatarUrl ?? null,
  };
  return toBase64Url(JSON.stringify(snapshot));
};

/** Lee la captura del fragmento de la URL; si falta o es ilegible no cambia nada. */
export const readStoreSnapshot = (hash: string): StoreSnapshot | null => {
  const raw = new URLSearchParams(hash.replace(/^#/, '')).get(STORE_SNAPSHOT_PARAM);
  if (!raw) return null;
  try {
    const parsed = snapshotSchema.safeParse(JSON.parse(fromBase64Url(raw)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

/** Aplica la captura a la base simulada de esta pestaña (el RUT y el borrador de la apariencia no se tocan). */
export const applyStoreSnapshot = (hash: string): void => {
  const snapshot = readStoreSnapshot(hash);
  if (!snapshot) return;
  db.storeSettings = {
    ...db.storeSettings,
    publishedAppearance: snapshot.publishedAppearance,
    legalData: { ...db.storeSettings.legalData, ...snapshot.legalData },
    policies: { ...db.storeSettings.policies, ...snapshot.policies },
    ...(snapshot.policiesVersion ? { policiesVersion: snapshot.policiesVersion } : {}),
    ...(snapshot.policiesUpdatedAt !== undefined ? { policiesUpdatedAt: snapshot.policiesUpdatedAt } : {}),
    pqrChannelUrl: snapshot.pqrChannelUrl,
    termsUrl: snapshot.termsUrl,
    privacyUrl: snapshot.privacyUrl,
    assistantEnabled: snapshot.assistantEnabled,
    assistantDisplayName: snapshot.assistantDisplayName ?? null,
    assistantWelcomeMessage: snapshot.assistantWelcomeMessage ?? null,
    assistantChatStyle: snapshot.assistantChatStyle ?? 'classic',
    assistantAvatarUrl: snapshot.assistantAvatarUrl ?? null,
  };
};
