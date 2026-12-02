/** Anchos del banco de pruebas: los mismos 6 puntos de verificación de `CLAUDE.md`. */
export const CATALOG_PREVIEW_WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
export const CATALOG_WIDTH_FULL = 'full' as const;
export const CATALOG_STATE = { normal: 'normal', disabled: 'disabled' } as const;

/** Parámetros de la dirección: entrada activa, vista previa (contenido del iframe) y estado deshabilitado forzado. */
export const CATALOG_PARAMS = { entry: 'entry', preview: 'preview', disabled: 'disabled' } as const;
export const CATALOG_PREVIEW_ON = '1';
