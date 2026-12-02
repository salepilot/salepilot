import { IMAGE_ACCEPTED_TYPES, IMAGE_MAX_BYTES } from '../storefront-theme/appearance.constants';

/** Mismos formatos y peso que el servidor acepta para las imágenes (JPG, PNG o WebP; hasta 2 MB). */
export const IMAGE_UPLOAD_ACCEPT = IMAGE_ACCEPTED_TYPES.join(',');
export const IMAGE_UPLOAD_ACCEPTED_TYPES = IMAGE_ACCEPTED_TYPES;
export const IMAGE_UPLOAD_MAX_BYTES = IMAGE_MAX_BYTES;
export const IMAGE_UPLOAD_MAX_MB = IMAGE_MAX_BYTES / (1024 * 1024);

/** Límite de imágenes por producto del contrato (`images` admite hasta 20). */
export const IMAGE_UPLOAD_DEFAULT_MAX = 20;

/** Las imágenes por enlace solo se aceptan por https (el servidor rechaza `http` ajeno). */
export const IMAGE_LINK_PROTOCOL = 'https:';

/** Alto táctil mínimo de los controles (WCAG 2.2, 44 px). */
export const IMAGE_UPLOAD_THUMB = 'h-16 w-16 shrink-0 rounded-lg border border-[var(--color-border)] object-cover bg-[var(--color-surface-muted)]';
