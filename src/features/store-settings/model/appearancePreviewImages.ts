import type { StoreAppearance, StoreAppearanceImage } from '@/shared/storefront-theme';
import { STORE_PREVIEW_BLOB_PREFIX } from './appearancePreview.constants';

/** Archivos locales por URL `blob:`; se conservan para que deshacer pueda volver a una imagen recién elegida. */
export type LocalPreviewFiles = Map<string, File>;

const blobToDataUrl = async (url: string): Promise<string> => {
  const response = await fetch(url);
  const blob = await response.blob();
  return fileToDataUrl(blob);
};

const fileToDataUrl = (file: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const resolveUrl = async (url: string, cache: Map<string, string>, file?: File): Promise<string> => {
  if (!url.startsWith(STORE_PREVIEW_BLOB_PREFIX)) return url;
  const cached = cache.get(url);
  if (cached) return cached;
  try {
    // Se lee el File directamente: `fetch(blob:)` lo bloquea la CSP `connect-src` del panel.
    const dataUrl = file ? await fileToDataUrl(file) : await blobToDataUrl(url);
    cache.set(url, dataUrl);
    return dataUrl;
  } catch {
    // Si el blob ya no existe, se conserva la URL original; el resto de la apariencia sigue funcionando.
    return url;
  }
};

const resolveImage = async (
  image: StoreAppearanceImage | null,
  cache: Map<string, string>,
  files: LocalPreviewFiles,
): Promise<StoreAppearanceImage | null> =>
  image ? { ...image, url: await resolveUrl(image.url, cache, files.get(image.url)) } : null;

/**
 * La tienda real está en otro origen y no puede cargar un `blob:` del panel. Antes de enviar la apariencia se
 * convierten las imágenes locales a `data:` (permitido por la CSP de imágenes), manteniendo una caché por blob.
 * Con el `File` pendiente se lee directamente, sin depender de `fetch(blob:)`, que la CSP del panel bloquea.
 */
export const resolvePreviewAppearanceImages = async (
  appearance: StoreAppearance,
  cache: Map<string, string>,
  localFiles: LocalPreviewFiles = new Map(),
): Promise<StoreAppearance> => {
  const [logo, hero, story, partners, banners] = await Promise.all([
    resolveImage(appearance.logo, cache, localFiles),
    resolveImage(appearance.hero, cache, localFiles),
    resolveImage(appearance.story, cache, localFiles),
    Promise.all(
      appearance.partners.map(async (partner) => ({
        ...partner,
        url: await resolveUrl(partner.url, cache, localFiles.get(partner.url)),
      })),
    ),
    Promise.all(appearance.banners.map(async (banner) => ({ ...banner, image: await resolveImage(banner.image, cache, localFiles) }))),
  ]);
  return { ...appearance, logo, hero, story, partners, banners };
};
