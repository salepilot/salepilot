import { http, HttpResponse } from 'msw';
import type { components } from '@/shared/api';
import { env } from '@/shared/config/env';
import { readImageSize } from '@/shared/media/imageSize';
import {
  defaultSectionsFor,
  defaultSectionsForLayout,
  previewAppearanceDocumentSchema,
  previewAppearanceSchema,
  validateAppearance,
  validateAppearanceDocumentTemplates,
} from '@/shared/storefront-theme';
import { db } from './db';
import { MOCK_QUERY_PARAM } from './panel/queryFlags';
import { STORE_SNAPSHOT_PARAM, buildStoreSnapshot } from './panel/storeSnapshot';

type Schemas = components['schemas'];
type StoreSettings = Schemas['StoreSettings'];
type StoreSettingsUpdate = Schemas['StoreSettingsUpdate'];
type StoreAppearanceUpdate = Schemas['StoreAppearanceUpdate'];
type ReadinessKey = Schemas['StoreReadiness']['items'][number]['key'];

const isFilled = (value: string): boolean => value.trim() !== '';
const isHttpUrl = (value: string): boolean => value === '' || /^https?:\/\//i.test(value);
const POLICY_MAX_LENGTH = 8000;
/** Documentos que se guardan desde el editor por documento; el orden es el del contrato. */
const POLICY_KEYS = ['terms', 'privacy', 'shipping', 'returns', 'warranty', 'rightOfWithdrawal', 'paymentReversal', 'pqr'] as const;
type PolicyKey = (typeof POLICY_KEYS)[number];
const isPolicyKey = (value: unknown): value is PolicyKey => POLICY_KEYS.some((key) => key === value);
const RUT_TYPES: readonly string[] = ['application/pdf', 'image/jpeg', 'image/png'];
const RUT_MAX_BYTES = 512 * 1024;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_KINDS: readonly string[] = ['logo', 'hero', 'story', 'partner', 'banner'];
/** Dimensiones simuladas: el servidor real las lee del archivo. */
const MOCK_IMAGE_SIZE = { width: 1600, height: 900 } as const;
/** Tamaño de bloque al convertir el archivo a base64 sin desbordar la pila de argumentos. */
const BINARY_CHUNK = 0x8000;

/** Valida el documento OS 2.0 con el mismo registro de secciones que usa la tienda; devuelve rutas de campo. */
const validateDocument = (raw: unknown): string[] => {
  if (raw === undefined) return [];
  const parsed = previewAppearanceDocumentSchema.safeParse(raw);
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => ['appearance.document', ...issue.path].join('.'));
  }
  return validateAppearanceDocumentTemplates(parsed.data, {
    allowLocalImages: true,
    allowBlobImages: false,
    requireAlt: true,
  })
    .filter((issue) => issue.severity === 'error')
    .map((issue) => `appearance.document.${issue.path}`);
};

/**
 * El mock no tiene un CDN real: conserva la imagen subida como `data:` para que el editor, la vista previa
 * y la tienda muestren la foto de verdad en lugar de un marcador con el nombre del archivo.
 */
export const toDataUrl = async (file: File): Promise<string> => {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let index = 0; index < bytes.length; index += BINARY_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(index, index + BINARY_CHUNK));
  }
  return `data:${file.type};base64,${btoa(binary)}`;
};

export const computeReadiness = (): StoreSettings['readiness'] => {
  const { legalData, policies, legalReviewedDate } = db.storeSettings;
  const checks: Record<ReadinessKey, boolean> = {
    // El RUT es opcional (PROPUESTA ajustable): el panel lo recuerda, pero no bloquea publicar.
    legal_data: [legalData.companyName, legalData.nit, legalData.address, legalData.phone, legalData.supportEmail].every(isFilled),
    legal_review: legalReviewedDate !== null,
    policies: Object.values(policies).every(isFilled),
    delivery_method: db.storeDeliveryOptions.some((option) => option.isEnabled),
    // Basta una pasarela conectada o un método manual activo.
    payment_method:
      db.storePayments.providers.some((provider) => provider.status === 'connected') ||
      db.storePayments.manualMethods.bankTransfer.isEnabled ||
      db.storePayments.manualMethods.cashOnDelivery.isEnabled,
    visible_product: db.products.some((product) => product.status === 'active' && product.inStock),
  };
  const items = (Object.keys(checks) as ReadinessKey[]).map((key) => ({ key, isMet: checks[key] }));
  return { isReady: items.every((item) => item.isMet), items };
};

/**
 * Simula la dirección que en producción entrega el servidor: <slug> + el host actual sin el subdominio del panel.
 * La tienda se abre en otra pestaña (otro host) y esa pestaña tiene su propia base simulada: no se entera de que el
 * panel publicó. Por eso, con la tienda publicada, la dirección lleva `?mock=storevisible` y la tienda se ve.
 */
const mockPublicUrl = (slug: string, isPublished: boolean, settings: Parameters<typeof buildStoreSnapshot>[0]): string => {
  const { hostname, port, protocol } = window.location;
  const panelPrefix = `${env.VITE_PANEL_SUBDOMAIN}.`;
  const baseHost = hostname.startsWith(panelPrefix) ? hostname.slice(panelPrefix.length) : hostname;
  const base = `${protocol}//${slug}.${baseHost}${port ? `:${port}` : ''}`;
  // La captura lleva lo ya publicado (apariencia, datos legales, políticas): la pestaña de la tienda no comparte base con el panel.
  // La captura viaja en el fragmento: no la envía al servidor y evita el 431 con políticas y apariencia largas.
  return isPublished ? `${base}/?${MOCK_QUERY_PARAM}=storevisible#${STORE_SNAPSHOT_PARAM}=${buildStoreSnapshot(settings)}` : base;
};

export const toStoreSettings = (): StoreSettings => ({
  ...db.storeSettings,
  publicUrl: mockPublicUrl(db.storeSettings.slug, db.storeSettings.status === 'published', db.storeSettings),
  readiness: computeReadiness(),
});

const validationError = (fields: string[]) =>
  HttpResponse.json(
    { code: 'validation_error', message: 'Revisa los campos del formulario', requestId: 'req_422', details: { fields } },
    { status: 422 },
  );

type PaymentProviderId = Schemas['PaymentProviderId'];
type StorePaymentProvider = Schemas['StorePaymentProvider'];
type StorePaymentSettings = Schemas['StorePaymentSettings'];
type WompiCredentialsInput = Schemas['WompiCredentialsInput'];
type StoreManualPayments = Schemas['StoreManualPayments'];

const PAYMENT_PROVIDERS: readonly string[] = ['wompi', 'mercadopago'];
const MOCK_WEBHOOK_URL = 'https://api.salepilot.co/webhooks/pagos/tnt_mock';
/** Simula la validación contra Wompi: en el mock una llave que no empieza por `pub_` o `prv_` es rechazada. */
const WOMPI_PUBLIC_PREFIX = /^pub_(test|prod)_/;
const WOMPI_PRIVATE_PREFIX = /^prv_(test|prod)_/;

const toPaymentSettings = (): StorePaymentSettings => ({ ...db.storePayments, webhookUrl: MOCK_WEBHOOK_URL });

const toPolicyVersion = (snapshot: (typeof db.storePolicyVersions)[number]): Schemas['StorePolicyVersion'] => ({
  id: snapshot.id,
  version: snapshot.version,
  publishedAt: snapshot.publishedAt,
  publishedByName: snapshot.publishedByName,
  isCurrent: snapshot.isCurrent,
});

const isPaymentProvider = (value: unknown): value is PaymentProviderId => typeof value === 'string' && PAYMENT_PROVIDERS.includes(value);

const replaceProvider = (next: StorePaymentProvider): void => {
  db.storePayments = {
    ...db.storePayments,
    providers: db.storePayments.providers.map((provider) => (provider.provider === next.provider ? next : provider)),
  };
};

/** Una tienda publicada que se queda sin método de pago vuelve a borrador, como al editar sus datos. */
const unpublishIfNotReady = (): void => {
  if (db.storeSettings.status === 'published' && !computeReadiness().isReady) {
    db.storeSettings = { ...db.storeSettings, status: 'draft', version: db.storeSettings.version + 1 };
  }
};

export const storePaymentsHandlers = [
  http.get('/api/v1/store-settings/payments', () => HttpResponse.json(toPaymentSettings())),

  http.put('/api/v1/store-settings/payments/wompi', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as WompiCredentialsInput | null;
    if (!body) return validationError(['body']);
    const invalid: string[] = [];
    if (!WOMPI_PUBLIC_PREFIX.test(body.publicKey ?? '')) invalid.push('publicKey');
    if (!WOMPI_PRIVATE_PREFIX.test(body.privateKey ?? '')) invalid.push('privateKey');
    if ((body.eventsSecret ?? '').length < 10) invalid.push('eventsSecret');
    if ((body.integritySecret ?? '').length < 10) invalid.push('integritySecret');
    if (invalid.length > 0) {
      return HttpResponse.json(
        { code: 'invalid_credentials', message: 'Wompi rechazó las credenciales', requestId: 'req_422', details: { fields: invalid } },
        { status: 422 },
      );
    }
    const saved: StorePaymentProvider = {
      provider: 'wompi',
      status: 'connected',
      mode: body.publicKey.startsWith('pub_prod_') ? 'live' : 'test',
      keyHint: `…${body.publicKey.slice(-4)}`,
      lastVerifiedAt: new Date().toISOString(),
    };
    replaceProvider(saved);
    return HttpResponse.json(saved);
  }),

  http.post('/api/v1/store-settings/payments/mercadopago/connect-sessions', ({ request }) => {
    replaceProvider({
      provider: 'mercadopago',
      status: 'connected',
      mode: 'test',
      keyHint: '…7788',
      lastVerifiedAt: new Date().toISOString(),
    });
    return HttpResponse.json(
      { authorizationUrl: `${new URL(request.url).origin}/store-settings?tab=payments&connected=mercadopago` },
      { status: 201 },
    );
  }),

  http.post('/api/v1/store-settings/payments/:provider/verify', ({ params }) => {
    if (!isPaymentProvider(params.provider)) return HttpResponse.json({ code: 'not_found', message: 'Pasarela no encontrada', requestId: 'req_404' }, { status: 404 });
    const current = db.storePayments.providers.find((provider) => provider.provider === params.provider);
    if (!current || current.status === 'not_connected') {
      return HttpResponse.json({ code: 'not_found', message: 'La pasarela no está conectada', requestId: 'req_404' }, { status: 404 });
    }
    const verified: StorePaymentProvider = { ...current, status: 'connected', lastVerifiedAt: new Date().toISOString() };
    replaceProvider(verified);
    return HttpResponse.json(verified);
  }),

  http.delete('/api/v1/store-settings/payments/:provider', ({ params }) => {
    if (!isPaymentProvider(params.provider)) return HttpResponse.json({ code: 'not_found', message: 'Pasarela no encontrada', requestId: 'req_404' }, { status: 404 });
    replaceProvider({ provider: params.provider, status: 'not_connected', mode: null, keyHint: null, lastVerifiedAt: null });
    unpublishIfNotReady();
    return HttpResponse.json(toPaymentSettings());
  }),

  http.put('/api/v1/store-settings/payments/manual', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as StoreManualPayments | null;
    if (!body) return validationError(['body']);
    const { bankTransfer } = body;
    const invalid: string[] = [];
    if (bankTransfer.isEnabled) {
      if (!isFilled(bankTransfer.bankName)) invalid.push('bankTransfer.bankName');
      if (!isFilled(bankTransfer.accountNumber)) invalid.push('bankTransfer.accountNumber');
      if (!isFilled(bankTransfer.holderName)) invalid.push('bankTransfer.holderName');
    }
    if (invalid.length > 0) return validationError(invalid);
    db.storePayments = { ...db.storePayments, manualMethods: body };
    unpublishIfNotReady();
    return HttpResponse.json(toPaymentSettings());
  }),
];

/** Tope de versiones que conserva el servidor (PROPUESTA ajustable, docs/decisiones.md). */
const APPEARANCE_VERSIONS_LIMIT = 10;
const MOCK_PUBLISHER_NAME = 'Carlos Mendoza';
let versionCounter = 0;

type AppearanceSuggestion = Schemas['StoreAppearanceSuggestion'];
type AppearanceStyle = Schemas['StoreAppearanceStyle'];

interface SuggestionPreset {
  keywords: readonly string[];
  id: string;
  title: string;
  description: string;
  style: Omit<AppearanceStyle, 'sections'>;
}

/**
 * Propuestas del servidor simulado. Solo valores curados (colores con contraste AA incluidos): una IA real tampoco
 * puede salirse de esta lista, y nunca propone textos, imágenes ni políticas.
 */
const SUGGESTION_PRESETS: readonly SuggestionPreset[] = [
  {
    keywords: ['elegante', 'sobrio', 'lujo', 'joyer', 'premium', 'clasic'],
    id: 'sug_elegant',
    title: 'Elegante y sobrio',
    description: 'Titulares con serifa, esquinas rectas y la portada con imagen a todo ancho.',
    style: { templateId: 'showcase', layoutId: 'editorial_magazine', colors: { primary: '#334155', accent: '#9a3412' }, fontPairId: 'editorial', radius: 'sm', density: 'comfortable', heroVariant: 'image' },
  },
  {
    keywords: ['moderno', 'limpio', 'minimal', 'tecnolog', 'simple'],
    id: 'sug_modern',
    title: 'Moderno y limpio',
    description: 'Tipografía geométrica, esquinas suaves y una densidad compacta.',
    style: { templateId: 'essential', layoutId: 'minimalist', colors: { primary: '#1d4ed8', accent: null }, fontPairId: 'geometric', radius: 'lg', density: 'compact', heroVariant: 'banner' },
  },
  {
    keywords: ['alegre', 'color', 'divertido', 'juguet', 'niño', 'nino', 'infantil'],
    id: 'sug_playful',
    title: 'Alegre y colorido',
    description: 'Tipografía redondeada, esquinas muy suaves y un color de acento que resalta.',
    style: { templateId: 'showcase', layoutId: 'visual_shopping', colors: { primary: '#be123c', accent: '#0f766e' }, fontPairId: 'rounded', radius: 'lg', density: 'comfortable', heroVariant: 'split' },
  },
  {
    keywords: ['oferta', 'promo', 'descuento', 'outlet', 'rebaja', 'liquidaci'],
    id: 'sug_promo',
    title: 'Ofertas y promociones',
    description: 'Estructura promocional con banner, categorías a la vista y catálogo denso.',
    style: { templateId: 'essential', layoutId: 'promotional_retail', colors: { primary: '#b91c1c', accent: '#1d4ed8' }, fontPairId: 'compact', radius: 'md', density: 'compact', heroVariant: 'banner' },
  },
  {
    keywords: ['servicio', 'cita', 'agenda', 'salon', 'salón', 'consult', 'clase'],
    id: 'sug_services',
    title: 'Cercano para servicios',
    description: 'Plantilla de servicios con tipografía humanista y la portada dividida.',
    style: { templateId: 'services', layoutId: 'monoproduct_hero', colors: { primary: '#0f766e', accent: null }, fontPairId: 'humanist', radius: 'lg', density: 'comfortable', heroVariant: 'split' },
  },
];

const FALLBACK_PRESET_IDS: readonly string[] = ['sug_modern', 'sug_elegant'];
const SUGGESTION_PROMPT_MAX = 300;

const toSuggestion = (preset: SuggestionPreset): AppearanceSuggestion => ({
  id: preset.id,
  title: preset.title,
  description: preset.description,
  style: { ...preset.style, sections: preset.style.layoutId ? defaultSectionsForLayout(preset.style.layoutId) : defaultSectionsFor(preset.style.templateId) },
});

/** Tope de las reglas de compra, en pesos (PROPUESTA ajustable, docs/decisiones.md). */
const PURCHASE_RULE_MAX_COP = 100_000_000;

const isValidRuleAmount = (value: unknown): value is number | null =>
  value === null || (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= PURCHASE_RULE_MAX_COP);

export const storeSettingsHandlers = [
  http.get('/api/v1/store-settings', () => HttpResponse.json(toStoreSettings())),

  // Sugerencias de estilo: solo propone, no guarda nada. Palabras clave simples en lugar de una IA real.
  http.post('/api/v1/store-settings/appearance/suggestions', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { prompt?: unknown } | null;
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (prompt === '' || prompt.length > SUGGESTION_PROMPT_MAX) return validationError(['prompt']);
    const lower = prompt.toLowerCase();
    const matches = SUGGESTION_PRESETS.filter((preset) => preset.keywords.some((word) => lower.includes(word)));
    const chosen = matches.length > 0 ? matches : SUGGESTION_PRESETS.filter((preset) => FALLBACK_PRESET_IDS.includes(preset.id));
    return HttpResponse.json({ items: chosen.slice(0, 3).map(toSuggestion) });
  }),

  http.get('/api/v1/store-settings/appearance/guidance', () => HttpResponse.json({ tourCompleted: db.appearanceTourCompleted })),

  http.put('/api/v1/store-settings/appearance/guidance', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { tourCompleted?: unknown } | null;
    if (typeof body?.tourCompleted !== 'boolean') return validationError(['tourCompleted']);
    db.appearanceTourCompleted = body.tourCompleted;
    return HttpResponse.json({ tourCompleted: db.appearanceTourCompleted });
  }),

  http.get('/api/v1/store-settings/extensions', () =>
    HttpResponse.json({
      items: db.storeExtensions.map(({ id, name, description, slot, enabled }) => ({ id, name, description, slot, enabled })),
    }),
  ),

  // Solo el propietario las activa o apaga; qué extensiones existen lo decide SalePilot, no el negocio.
  http.put('/api/v1/store-settings/extensions/:extensionId', async ({ request, params }) => {
    const body = (await request.json().catch(() => null)) as { enabled?: unknown } | null;
    if (typeof body?.enabled !== 'boolean') return validationError(['enabled']);
    const index = db.storeExtensions.findIndex((item) => item.id === params.extensionId);
    const current = db.storeExtensions[index];
    if (index < 0 || !current) {
      return HttpResponse.json({ code: 'not_found', message: 'Esa extensión no está instalada', requestId: 'req_404' }, { status: 404 });
    }
    const next = { ...current, enabled: body.enabled };
    db.storeExtensions = db.storeExtensions.map((item, position) => (position === index ? next : item));
    return HttpResponse.json({ id: next.id, name: next.name, description: next.description, slot: next.slot, enabled: next.enabled });
  }),

  http.get('/api/v1/store-settings/delivery-options', () => HttpResponse.json({ items: db.storeDeliveryOptions })),

  // Reemplaza la lista completa (hasta 5). Sin `id` la opción es nueva; el servidor valida y es quien aplica el envío gratis.
  http.put('/api/v1/store-settings/delivery-options', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { items?: Array<Partial<Schemas['StoreDeliveryOption']>> } | null;
    const items = body?.items;
    if (!Array.isArray(items) || items.length > 5) return validationError(['items']);
    const invalid = items.flatMap((item, index) => {
      const fields: string[] = [];
      if (typeof item.name !== 'string' || item.name.trim().length < 1 || item.name.length > 80) fields.push(`items.${index}.name`);
      if (typeof item.costCop !== 'number' || !Number.isInteger(item.costCop) || item.costCop < 0 || item.costCop > PURCHASE_RULE_MAX_COP) fields.push(`items.${index}.costCop`);
      if (typeof item.estimatedDays !== 'string' || item.estimatedDays.trim().length < 1 || item.estimatedDays.length > 60) fields.push(`items.${index}.estimatedDays`);
      if (typeof item.isEnabled !== 'boolean') fields.push(`items.${index}.isEnabled`);
      return fields;
    });
    if (invalid.length > 0) return validationError(invalid);
    db.storeDeliveryOptions = items.map((item, index) => ({
      id: item.id ?? `del_${Date.now()}_${index}`,
      name: String(item.name).trim(),
      costCop: Number(item.costCop),
      estimatedDays: String(item.estimatedDays).trim(),
      isEnabled: item.isEnabled === true,
    }));
    return HttpResponse.json({ items: db.storeDeliveryOptions });
  }),

  http.get('/api/v1/store-settings/purchase-rules', () => HttpResponse.json(db.storePurchaseRules)),

  // Solo el propietario las define; el servidor las valida y es quien aplica el envío gratis y el pedido mínimo.
  http.put('/api/v1/store-settings/purchase-rules', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as Schemas['StorePurchaseRules'] | null;
    if (!body) return validationError(['body']);
    const invalid: string[] = [];
    if (!isValidRuleAmount(body.freeShippingFromCop)) invalid.push('freeShippingFromCop');
    if (!isValidRuleAmount(body.minimumOrderCop)) invalid.push('minimumOrderCop');
    if (
      invalid.length === 0 &&
      body.freeShippingFromCop !== null &&
      body.minimumOrderCop !== null &&
      body.freeShippingFromCop < body.minimumOrderCop
    ) {
      invalid.push('freeShippingFromCop');
    }
    if (invalid.length > 0) return validationError(invalid);
    db.storePurchaseRules = { freeShippingFromCop: body.freeShippingFromCop, minimumOrderCop: body.minimumOrderCop };
    return HttpResponse.json(db.storePurchaseRules);
  }),

  http.patch('/api/v1/store-settings/policies/:key', async ({ params, request }) => {
    const key = params.key;
    if (!isPolicyKey(key)) {
      return HttpResponse.json({ code: 'not_found', message: 'Documento no encontrado', requestId: 'req_404' }, { status: 404 });
    }
    const body = (await request.json().catch(() => null)) as Schemas['StorePolicyUpdate'] | null;
    if (!body || !Number.isInteger(body.policiesVersion) || typeof body.content !== 'string') return validationError(['body']);
    if (body.content.length > POLICY_MAX_LENGTH) return validationError(['content']);
    if (body.policiesVersion !== db.storeSettings.policiesVersion) {
      return HttpResponse.json(
        { code: 'version_conflict', message: 'Otra persona modificó las políticas. Recarga para ver los cambios.', requestId: 'req_409' },
        { status: 409 },
      );
    }

    // Guardar el mismo texto no crea una versión nueva: el editor puede reenviar sin cambios.
    if (body.content === db.storeSettings.policies[key]) return HttpResponse.json(toStoreSettings());

    const policies = { ...db.storeSettings.policies, [key]: body.content };
    const nextVersion = db.storeSettings.policiesVersion + 1;
    const publishedAt = new Date().toISOString();
    db.storeSettings = {
      ...db.storeSettings,
      policies,
      policiesVersion: nextVersion,
      policiesUpdatedAt: publishedAt,
    };
    db.storePolicyVersions = db.storePolicyVersions.map((version) => ({ ...version, isCurrent: false }));
    db.storePolicyVersions.unshift({
      id: `polv_${Date.now()}`,
      version: nextVersion,
      publishedAt,
      publishedByName: MOCK_PUBLISHER_NAME,
      isCurrent: true,
      policies,
    });
    // Vaciar un documento de una tienda publicada la devuelve a borrador (el servidor repite la regla).
    // No se toca `version`: el guardado de una política no debe borrar el resto del formulario abierto.
    if (db.storeSettings.status === 'published' && !computeReadiness().isReady) {
      db.storeSettings = { ...db.storeSettings, status: 'draft' };
    }
    return HttpResponse.json(toStoreSettings());
  }),

  http.patch('/api/v1/store-settings/policy-links', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as Schemas['StorePolicyLinksUpdate'] | null;
    if (!body || !Number.isInteger(body.policiesVersion)) return validationError(['body']);
    if (body.policiesVersion !== db.storeSettings.policiesVersion) {
      return HttpResponse.json(
        { code: 'version_conflict', message: 'Otra persona modificó las políticas. Recarga para ver los cambios.', requestId: 'req_409' },
        { status: 409 },
      );
    }
    const invalid: string[] = [];
    for (const key of ['pqrChannelUrl', 'termsUrl', 'privacyUrl'] as const) {
      if (typeof body[key] !== 'string' || !isHttpUrl(body[key])) invalid.push(key);
    }
    if (invalid.length > 0) return validationError(invalid);

    db.storeSettings = {
      ...db.storeSettings,
      pqrChannelUrl: body.pqrChannelUrl,
      termsUrl: body.termsUrl,
      privacyUrl: body.privacyUrl,
    };
    return HttpResponse.json(toStoreSettings());
  }),

  http.get('/api/v1/store-settings/policies/versions', () =>
    HttpResponse.json({ items: db.storePolicyVersions.map(toPolicyVersion) }),
  ),

  http.post('/api/v1/store-settings/policies/versions/:versionId/restore', async ({ params, request }) => {
    const body = (await request.json().catch(() => null)) as Schemas['StorePolicyRestore'] | null;
    if (!body || typeof body.version !== 'number') return validationError(['version']);
    if (body.version !== db.storeSettings.version) {
      return HttpResponse.json(
        { code: 'version_conflict', message: 'Otra persona modificó la tienda. Recarga para ver los cambios.', requestId: 'req_409' },
        { status: 409 },
      );
    }
    const snapshot = db.storePolicyVersions.find((version) => version.id === params.versionId);
    if (!snapshot) return HttpResponse.json({ code: 'not_found', message: 'Versión no encontrada', requestId: 'req_404' }, { status: 404 });

    const nextVersion = db.storeSettings.policiesVersion + 1;
    const publishedAt = new Date().toISOString();
    db.storeSettings = {
      ...db.storeSettings,
      policies: snapshot.policies,
      policiesVersion: nextVersion,
      policiesUpdatedAt: publishedAt,
      version: db.storeSettings.version + 1,
    };
    db.storePolicyVersions = db.storePolicyVersions.map((version) => ({ ...version, isCurrent: false }));
    db.storePolicyVersions.unshift({
      id: `polv_${Date.now()}`,
      version: nextVersion,
      publishedAt,
      publishedByName: MOCK_PUBLISHER_NAME,
      isCurrent: true,
      policies: snapshot.policies,
    });
    return HttpResponse.json(toStoreSettings());
  }),

  http.get('/api/v1/store-settings/appearance/images', () =>
    HttpResponse.json({ items: [...db.storeMedia].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }),
  ),

  // PATCH parcial: solo el borrador de la apariencia; no toca ni valida datos legales, políticas ni RUT.
  http.patch('/api/v1/store-settings/appearance', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as StoreAppearanceUpdate | null;
    if (!body) return validationError(['body']);

    if (body.version !== db.storeSettings.version) {
      return HttpResponse.json(
        { code: 'version_conflict', message: 'Otra persona modificó la tienda. Recarga para ver los cambios.', requestId: 'req_409' },
        { status: 409 },
      );
    }

    const parsed = previewAppearanceSchema.safeParse(body.appearance);
    const invalid = parsed.success ? validateAppearance(parsed.data).map((issue) => issue.field) : ['appearance'];
    invalid.push(...validateDocument(body.appearance.document));
    if (invalid.length > 0) return validationError(invalid);

    db.storeSettings = { ...db.storeSettings, appearance: body.appearance, version: db.storeSettings.version + 1 };
    return HttpResponse.json(toStoreSettings());
  }),

  http.put('/api/v1/store-settings', async ({ request }) => {
    const body = (await request.json().catch(() => null)) as StoreSettingsUpdate | null;
    if (!body) return validationError(['body']);

    if (body.version !== db.storeSettings.version) {
      return HttpResponse.json(
        { code: 'version_conflict', message: 'Otra persona modificó la tienda. Recarga para ver los cambios.', requestId: 'req_409' },
        { status: 409 },
      );
    }

    const invalid: string[] = [];
    if (!EMAIL.test(body.legalData.supportEmail)) invalid.push('legalData.supportEmail');
    for (const key of ['pqrChannelUrl', 'termsUrl', 'privacyUrl'] as const) {
      if (!isHttpUrl(body[key])) invalid.push(key);
    }
    if (body.legalReviewedDate !== null && !ISO_DATE.test(body.legalReviewedDate)) invalid.push('legalReviewedDate');
    if (body.assistantDisplayName && body.assistantDisplayName.length > 40) invalid.push('assistantDisplayName');
    if (body.assistantWelcomeMessage && body.assistantWelcomeMessage.length > 160) invalid.push('assistantWelcomeMessage');
    if (body.assistantChatStyle !== undefined && body.assistantChatStyle !== 'classic' && body.assistantChatStyle !== 'modern') invalid.push('assistantChatStyle');
    if (Object.values(body.policies).some((text) => text.length > 8000)) invalid.push('policies');
    const policiesChanged =
      Object.keys(body.policies).length !== Object.keys(db.storeSettings.policies).length ||
      (Object.keys(body.policies) as (keyof typeof body.policies)[]).some(
        (key) => body.policies[key] !== db.storeSettings.policies[key],
      );
    if (body.appearance) {
      const parsed = previewAppearanceSchema.safeParse(body.appearance);
      if (!parsed.success) invalid.push('appearance');
      else invalid.push(...validateAppearance(parsed.data).map((issue) => issue.field));
      invalid.push(...validateDocument(body.appearance.document));
    }
    if (invalid.length > 0) return validationError(invalid);

    const nextPoliciesVersion = policiesChanged ? db.storeSettings.policiesVersion + 1 : db.storeSettings.policiesVersion;
    const policiesPublishedAt = new Date().toISOString();
    db.storeSettings = {
      ...db.storeSettings,
      ...(body.appearance ? { appearance: body.appearance } : {}),
      legalData: body.legalData,
      policies: body.policies,
      ...(policiesChanged
        ? { policiesVersion: nextPoliciesVersion, policiesUpdatedAt: policiesPublishedAt }
        : {}),
      pqrChannelUrl: body.pqrChannelUrl,
      termsUrl: body.termsUrl,
      privacyUrl: body.privacyUrl,
      assistantEnabled: body.assistantEnabled,
      assistantDisplayName: body.assistantDisplayName ?? null,
      assistantWelcomeMessage: body.assistantWelcomeMessage ?? null,
      assistantChatStyle: body.assistantChatStyle ?? 'classic',
      assistantAvatarUrl: body.assistantAvatarUrl ?? null,
      legalReviewedDate: body.legalReviewedDate,
      version: db.storeSettings.version + 1,
    };
    if (policiesChanged) {
      db.storePolicyVersions = db.storePolicyVersions.map((version) => ({ ...version, isCurrent: false }));
      db.storePolicyVersions.unshift({
        id: `polv_${Date.now()}`,
        version: nextPoliciesVersion,
        publishedAt: policiesPublishedAt,
        publishedByName: MOCK_PUBLISHER_NAME,
        isCurrent: true,
        policies: body.policies,
      });
    }
    // Una tienda publicada que deja de cumplir los requisitos vuelve a borrador y deja de ser visitable.
    if (db.storeSettings.status === 'published' && !computeReadiness().isReady) {
      db.storeSettings = { ...db.storeSettings, status: 'draft' };
    }
    return HttpResponse.json(toStoreSettings());
  }),

  http.post('/api/v1/store-settings/rut', async ({ request }) => {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!file || typeof file === 'string') return validationError(['file']);
    if (!RUT_TYPES.includes(file.type) || file.size === 0 || file.size > RUT_MAX_BYTES) {
      return HttpResponse.json(
        { code: 'invalid_file', message: 'El archivo debe ser PDF, JPG o PNG de hasta 512 KB', requestId: 'req_422' },
        { status: 422 },
      );
    }
    return HttpResponse.json({
      rutFileName: file.name,
      rutFileUrl: `https://cdn.ejemplo.co/rut/${encodeURIComponent(file.name)}`,
    });
  }),

  http.post('/api/v1/store-settings/appearance/images', async ({ request }) => {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    const kind = form?.get('kind');
    if (!file || typeof file === 'string' || typeof kind !== 'string' || !IMAGE_KINDS.includes(kind)) {
      return validationError(['file']);
    }
    if (!IMAGE_TYPES.includes(file.type) || file.size === 0 || file.size > IMAGE_MAX_BYTES) {
      return HttpResponse.json(
        { code: 'invalid_file', message: 'La imagen debe ser JPG, PNG o WebP de hasta 2 MB', requestId: 'req_422' },
        { status: 422 },
      );
    }
    const [url, size] = await Promise.all([toDataUrl(file), readImageSize(file)]);
    const dimensions = size ?? MOCK_IMAGE_SIZE;
    db.storeMedia = [
      {
        id: `media_${Date.now()}`,
        url,
        fileName: file.name,
        ...dimensions,
        createdAt: new Date().toISOString(),
      },
      ...db.storeMedia,
    ];
    return HttpResponse.json({ url, ...dimensions });
  }),

  http.post('/api/v1/store-settings/appearance/publish', () => {
    const issues = validateAppearance(db.storeSettings.appearance);
    const documentIssues = validateDocument(db.storeSettings.appearance.document);
    if (issues.length > 0 || documentIssues.length > 0) {
      return HttpResponse.json(
        {
          code: 'appearance_contrast',
          message: 'La apariencia no cumple los requisitos de contraste o de secciones',
          requestId: 'req_422',
          details: { fields: [...issues.map((issue) => issue.field), ...documentIssues] },
        },
        { status: 422 },
      );
    }
    db.storeSettings = {
      ...db.storeSettings,
      publishedAppearance: db.storeSettings.appearance,
      version: db.storeSettings.version + 1,
    };
    // Cada publicación deja un snapshot; el servidor conserva solo las últimas versiones (tope ajustable).
    db.storeAppearanceVersions = [
      {
        id: `apv_${String(++versionCounter).padStart(4, '0')}`,
        publishedAt: new Date().toISOString(),
        publishedByName: MOCK_PUBLISHER_NAME,
        appearance: structuredClone(db.storeSettings.appearance),
      },
      ...db.storeAppearanceVersions,
    ].slice(0, APPEARANCE_VERSIONS_LIMIT);
    return HttpResponse.json(toStoreSettings());
  }),

  http.get('/api/v1/store-settings/appearance/versions', () =>
    HttpResponse.json({
      items: db.storeAppearanceVersions.map(({ id, publishedAt, publishedByName }, index) => ({
        id,
        publishedAt,
        publishedByName,
        isCurrent: index === 0,
      })),
    }),
  ),

  // Restaurar solo reemplaza el borrador: la tienda pública (publishedAppearance) no cambia.
  http.post('/api/v1/store-settings/appearance/versions/:versionId/restore', async ({ request, params }) => {
    const body = (await request.json().catch(() => null)) as { version?: number } | null;
    if (!body) return validationError(['body']);
    if (body.version !== db.storeSettings.version) {
      return HttpResponse.json(
        { code: 'version_conflict', message: 'Otra persona modificó la tienda. Recarga para ver los cambios.', requestId: 'req_409' },
        { status: 409 },
      );
    }
    const snapshot = db.storeAppearanceVersions.find((item) => item.id === params.versionId);
    if (!snapshot) {
      return HttpResponse.json(
        { code: 'not_found', message: 'Esa versión ya no está disponible.', requestId: 'req_404' },
        { status: 404 },
      );
    }
    db.storeSettings = {
      ...db.storeSettings,
      appearance: structuredClone(snapshot.appearance),
      version: db.storeSettings.version + 1,
    };
    return HttpResponse.json(toStoreSettings());
  }),

  http.post('/api/v1/store-settings/publish', () => {
    const readiness = computeReadiness();
    if (!readiness.isReady) {
      return HttpResponse.json(
        {
          code: 'store_not_ready',
          message: 'La tienda aún no cumple los requisitos para publicarse',
          requestId: 'req_422',
          details: { missing: readiness.items.filter((item) => !item.isMet).map((item) => item.key) },
        },
        { status: 422 },
      );
    }
    db.storeSettings = { ...db.storeSettings, status: 'published', version: db.storeSettings.version + 1 };
    return HttpResponse.json(toStoreSettings());
  }),

  http.post('/api/v1/store-settings/unpublish', () => {
    db.storeSettings = { ...db.storeSettings, status: 'draft', version: db.storeSettings.version + 1 };
    return HttpResponse.json(toStoreSettings());
  }),
];
