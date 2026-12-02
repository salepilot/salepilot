import type { components } from '@salepilot/contract';
import { newId } from '../../../shared/ids.js';
import { ERROR_CODES, AppError, invalidFile, notFound, validationFailed, versionConflict } from '../../../shared/errors.js';
import {
  APPEARANCE_VERSIONS_LIMIT,
  MEDIA_LIBRARY_LIMIT,
  RUT_MAX_BYTES,
  SUGGESTION_PROMPT_MAX,
  cleanFileName,
  defaultSectionsFor,
  detectRutKind,
  validateAppearance,
  validateDocumentSize,
} from '../domain/appearanceRules.js';
import type { StoreAppearance, StoreSettingsRecord } from '../domain/types.js';
import { ensureSettings, rutDownloadUrl, toView, type StoreDeps, type StoreSettingsView } from './settingsUseCases.js';

type Schemas = components['schemas'];

export interface Actor {
  tenantId: string;
  userId: string;
}

const APPEARANCE_FOLDER = 'store';
const RUT_FOLDER = 'rut';
const RUT_URL_SECONDS = 300;
/** Mensaje del 422 por contraste, igual para el panel y la API. */
const CONTRAST_MESSAGE = 'La apariencia no cumple los requisitos de contraste (WCAG AA).';

const problemsOf = (deps: StoreDeps, appearance: StoreAppearance) => [
  ...validateAppearance(appearance, { isOwnUrl: deps.files.isOwnImageUrl }),
  ...validateDocumentSize(appearance).map((problem) => ({ ...problem, code: 'validation_failed' as const })),
];

/**
 * 422 de la apariencia: `appearance_contrast` si falla un color (así lo declara el contrato) y `validation_failed` en el
 * resto; `details.fields` lista todas las rutas para que la persona corrija de una vez.
 */
const appearanceError = (problems: ReturnType<typeof problemsOf>): AppError => {
  if (!problems.some((problem) => problem.code === 'appearance_contrast')) {
    return validationFailed(problems.map(({ field, error }) => ({ field, error })));
  }
  const fields = problems.map(({ field, error }) => ({ field, error }));
  return new AppError(422, ERROR_CODES.appearanceContrast, CONTRAST_MESSAGE, {
    field: fields[0]?.field ?? '',
    error: fields[0]?.error ?? '',
    fields,
  });
};

const settled = async (deps: StoreDeps, result: StoreSettingsRecord | 'conflict' | 'missing'): Promise<StoreSettingsView> => {
  if (result === 'conflict') throw versionConflict();
  if (result === 'missing') throw notFound();
  return toView(deps, result);
};

// ---- Borrador y publicación ----

/** Guarda solo el borrador de la apariencia. No toca datos legales, políticas ni RUT. */
export const saveAppearanceDraft = async (
  deps: StoreDeps,
  actor: Actor,
  input: { version: number; appearance: StoreAppearance },
): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const current = await ensureSettings(deps, actor.tenantId);
  const problems = problemsOf(deps, input.appearance);
  if (problems.length > 0) throw appearanceError(problems);
  // Una plantilla apagada por la plataforma no se puede elegir de nuevo; quien ya la usa conserva la suya.
  if (input.appearance.templateId !== current.appearance.templateId && deps.templates && !(await deps.templates.allowed(actor.tenantId, input.appearance.templateId))) {
    throw validationFailed([{ field: 'appearance.templateId', error: 'Esta plantilla no está disponible por ahora. Elige otra.' }]);
  }
  return settled(deps, await deps.appearance.saveDraft(actor.tenantId, input.appearance, input.version, deps.clock.now()));
};

/** Promueve el borrador guardado y crea una versión inmutable. El servidor vuelve a validar: no confía en lo guardado. */
export const publishAppearance = async (deps: StoreDeps, actor: Actor): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const record = await ensureSettings(deps, actor.tenantId);
  const problems = problemsOf(deps, record.appearance);
  if (problems.length > 0) throw appearanceError(problems);

  const now = deps.clock.now();
  const publishedByName = (await deps.people.nameOf(actor.userId)) ?? '';
  const version = { id: newId('apv'), tenantId: actor.tenantId, appearance: record.appearance, publishedAt: now, publishedById: actor.userId, publishedByName };
  return settled(deps, await deps.appearance.publishDraft(actor.tenantId, record.version, version, APPEARANCE_VERSIONS_LIMIT, now));
};

export const listAppearanceVersions = async (deps: StoreDeps, tenantId: string): Promise<Schemas['StoreAppearanceVersionList']> => {
  const record = await ensureSettings(deps, tenantId);
  const versions = await deps.appearance.listVersions(tenantId);
  return {
    items: versions.map((version) => ({
      id: version.id,
      publishedAt: version.publishedAt.toISOString(),
      publishedByName: version.publishedByName,
      isCurrent: version.id === record.publishedAppearanceVersionId,
    })),
  };
};

/** Reemplaza el borrador por el contenido de una versión. No publica: la tienda pública no cambia. */
export const restoreAppearanceVersion = async (
  deps: StoreDeps,
  actor: Actor,
  versionId: string,
  input: { version: number },
): Promise<StoreSettingsView> => {
  await deps.gate.requireWritable(actor.tenantId);
  await ensureSettings(deps, actor.tenantId);
  const found = await deps.appearance.findVersion(actor.tenantId, versionId);
  if (!found) throw notFound();
  return settled(deps, await deps.appearance.restoreDraft(actor.tenantId, found.appearance, input.version, deps.clock.now()));
};

// ---- Imágenes ----

export const listAppearanceImages = async (deps: StoreDeps, tenantId: string): Promise<Schemas['StoreMediaLibrary']> => {
  await ensureSettings(deps, tenantId);
  const assets = await deps.appearance.listMedia(tenantId, MEDIA_LIBRARY_LIMIT);
  return {
    items: assets.map((asset) => ({
      id: asset.id,
      url: asset.url,
      fileName: asset.fileName,
      width: asset.width,
      height: asset.height,
      createdAt: asset.createdAt.toISOString(),
    })),
  };
};

/** Procesa la imagen (JPG, PNG o WebP; nunca SVG), la guarda bajo el negocio y la registra en su biblioteca. */
export const uploadAppearanceImage = async (
  deps: StoreDeps,
  actor: Actor,
  input: { bytes: Buffer; fileName: string },
): Promise<Schemas['StoreAppearanceUpload']> => {
  await deps.gate.requireWritable(actor.tenantId);
  if (input.bytes.length === 0) throw invalidFile('El archivo está vacío.');
  const uploaded = await deps.files.uploadImage(actor.tenantId, APPEARANCE_FOLDER, input.bytes);
  await deps.appearance.addMedia({
    id: newId('media'),
    tenantId: actor.tenantId,
    url: uploaded.url,
    fileName: cleanFileName(input.fileName, 'imagen'),
    width: uploaded.width,
    height: uploaded.height,
    createdAt: deps.clock.now(),
  });
  return uploaded;
};

// ---- RUT (privado) ----

/**
 * Guarda la copia del RUT (PDF, JPG o PNG, máximo 512 KB). El tipo sale de los primeros bytes, no del nombre. Es un documento
 * tributario: va a una carpeta privada y solo se lee con sesión de propietario o administrador (Ley 1581).
 */
export const uploadRut = async (
  deps: StoreDeps,
  actor: Actor,
  input: { bytes: Buffer; fileName: string },
): Promise<Schemas['StoreRutFile']> => {
  await deps.gate.requireWritable(actor.tenantId);
  if (input.bytes.length === 0) throw invalidFile('El archivo está vacío.');
  if (input.bytes.length > RUT_MAX_BYTES) throw invalidFile('El RUT debe pesar máximo 512 KB.');
  const kind = detectRutKind(input.bytes);
  if (kind === null) throw invalidFile('El RUT debe ser un PDF, JPG o PNG.');

  await ensureSettings(deps, actor.tenantId);
  const contentType = kind === 'pdf' ? 'application/pdf' : kind === 'jpg' ? 'image/jpeg' : 'image/png';
  const key = await deps.files.putPrivate(actor.tenantId, RUT_FOLDER, kind, contentType, input.bytes);
  const fileName = cleanFileName(input.fileName, `RUT.${kind}`);
  const saved = await deps.appearance.setRutFile(actor.tenantId, { key, fileName, uploadedAt: deps.clock.now() }, deps.clock.now());
  if (saved === 'missing') throw notFound();
  return { rutFileName: fileName, rutFileUrl: rutDownloadUrl(deps) };
};

/** Dirección temporal para ver el RUT; 404 si el negocio no subió ninguno. */
export const rutReadUrl = async (deps: StoreDeps, tenantId: string): Promise<string> => {
  const record = await ensureSettings(deps, tenantId);
  if (record.rutFile === null) throw notFound();
  return deps.files.readUrl(record.rutFile.key, RUT_URL_SECONDS);
};

// ---- Recorrido de ayuda (por persona) ----

export const getAppearanceGuidance = async (deps: StoreDeps, actor: Actor): Promise<Schemas['StoreAppearanceGuidance']> => ({
  tourCompleted: await deps.appearance.getTourCompleted(actor.tenantId, actor.userId),
});

export const setAppearanceGuidance = async (
  deps: StoreDeps,
  actor: Actor,
  input: Schemas['StoreAppearanceGuidance'],
): Promise<Schemas['StoreAppearanceGuidance']> => {
  await deps.appearance.setTourCompleted(actor.tenantId, actor.userId, input.tourCompleted, deps.clock.now());
  return { tourCompleted: input.tourCompleted };
};

// ---- Sugerencias de estilo ----

type Style = Schemas['StoreAppearanceStyle'];

interface Preset {
  keywords: readonly string[];
  id: string;
  title: string;
  description: string;
  style: Omit<Style, 'sections'>;
}

/**
 * PROPUESTA (ajustable): sin proveedor de IA conectado, las propuestas salen de esta lista curada elegida por palabras
 * clave. Solo valores que el servidor acepta (colores con contraste AA incluidos); nunca textos, imágenes ni políticas.
 * Cuando se conecte una IA, cobrará cuota de `ai_tokens` y el plan la exigirá con `requireFeature`.
 */
const PRESETS: readonly Preset[] = [
  { keywords: ['elegante', 'sobrio', 'lujo', 'joyer', 'premium', 'clasic'], id: 'sug_elegant', title: 'Elegante y sobrio', description: 'Titulares con serifa, esquinas rectas y la portada con imagen a todo ancho.', style: { templateId: 'showcase', layoutId: 'editorial_magazine', colors: { primary: '#334155', accent: '#9a3412' }, fontPairId: 'editorial', radius: 'sm', density: 'comfortable', heroVariant: 'image' } },
  { keywords: ['moderno', 'limpio', 'minimal', 'tecnolog', 'simple'], id: 'sug_modern', title: 'Moderno y limpio', description: 'Tipografía geométrica, esquinas suaves y una densidad compacta.', style: { templateId: 'essential', layoutId: 'minimalist', colors: { primary: '#1d4ed8', accent: null }, fontPairId: 'geometric', radius: 'lg', density: 'compact', heroVariant: 'banner' } },
  { keywords: ['alegre', 'color', 'divertido', 'juguet', 'niño', 'nino', 'infantil'], id: 'sug_playful', title: 'Alegre y colorido', description: 'Tipografía redondeada, esquinas muy suaves y un color de acento que resalta.', style: { templateId: 'showcase', layoutId: 'visual_shopping', colors: { primary: '#be123c', accent: '#0f766e' }, fontPairId: 'rounded', radius: 'lg', density: 'comfortable', heroVariant: 'split' } },
  { keywords: ['oferta', 'promo', 'descuento', 'outlet', 'rebaja', 'liquidaci'], id: 'sug_promo', title: 'Ofertas y promociones', description: 'Estructura promocional con banner, categorías a la vista y catálogo denso.', style: { templateId: 'essential', layoutId: 'promotional_retail', colors: { primary: '#b91c1c', accent: '#1d4ed8' }, fontPairId: 'compact', radius: 'md', density: 'compact', heroVariant: 'banner' } },
  { keywords: ['servicio', 'cita', 'agenda', 'salon', 'salón', 'consult', 'clase'], id: 'sug_services', title: 'Cercano para servicios', description: 'Plantilla de servicios con tipografía humanista y la portada dividida.', style: { templateId: 'services', layoutId: 'monoproduct_hero', colors: { primary: '#0f766e', accent: null }, fontPairId: 'humanist', radius: 'lg', density: 'comfortable', heroVariant: 'split' } },
];

const FALLBACK_IDS: readonly string[] = ['sug_modern', 'sug_elegant'];
const MAX_SUGGESTIONS = 3;

export const suggestAppearance = async (
  deps: StoreDeps,
  actor: Actor,
  input: Schemas['StoreAppearanceSuggestionRequest'],
): Promise<Schemas['StoreAppearanceSuggestionList']> => {
  await deps.gate.requireWritable(actor.tenantId);
  const prompt = input.prompt.trim();
  if (prompt === '' || prompt.length > SUGGESTION_PROMPT_MAX) {
    throw validationFailed([{ field: 'prompt', error: 'Describe el estilo en máximo 300 caracteres.' }]);
  }
  const lower = prompt.toLowerCase();
  const matches = PRESETS.filter((preset) => preset.keywords.some((word) => lower.includes(word)));
  const chosen = matches.length > 0 ? matches : FALLBACK_IDS.flatMap((id) => PRESETS.filter((preset) => preset.id === id));
  return {
    items: chosen.slice(0, MAX_SUGGESTIONS).map((preset) => ({
      id: preset.id,
      title: preset.title,
      description: preset.description,
      style: { ...preset.style, sections: defaultSectionsFor(preset.style) },
    })),
  };
};
