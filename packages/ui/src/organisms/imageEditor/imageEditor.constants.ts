/** Usos de una foto en la tienda; cada uno fija las proporciones permitidas y el tamaño de salida. */
export const IMAGE_EDIT_PRESET_KEYS = ['logo', 'hero', 'story', 'partner', 'banner', 'avatar'] as const;
export type ImageEditPresetKey = (typeof IMAGE_EDIT_PRESET_KEYS)[number];

export interface ImageEditRatio {
  /** Identificador estable de la proporción (clave i18n y valor del selector). */
  id: string;
  width: number;
  height: number;
}

export interface ImageEditPreset {
  /** Proporciones entre las que se puede elegir; la primera es la inicial. */
  ratios: readonly ImageEditRatio[];
  /** Ancho máximo del archivo resultante en píxeles (nunca se amplía más que la foto original). */
  maxWidth: number;
  /** Ofrece «Quitar fondo liso»: tiene sentido en logos y marcas, no en portadas ni fotos de historia. */
  transparentBackground: boolean;
}

/** PROPUESTA (ajustable): proporciones y tamaños de salida por uso. Cambiarlos no toca la lógica. */
export const IMAGE_EDIT_PRESETS: Readonly<Record<ImageEditPresetKey, ImageEditPreset>> = {
  logo: { ratios: [{ id: 'square', width: 1, height: 1 }, { id: 'wide', width: 3, height: 1 }], maxWidth: 512, transparentBackground: true },
  hero: { ratios: [{ id: 'landscape', width: 16, height: 9 }, { id: 'panorama', width: 21, height: 9 }], maxWidth: 1920, transparentBackground: false },
  story: { ratios: [{ id: 'standard', width: 4, height: 3 }, { id: 'square', width: 1, height: 1 }], maxWidth: 1200, transparentBackground: false },
  banner: { ratios: [{ id: 'landscape', width: 16, height: 9 }, { id: 'panorama', width: 21, height: 9 }], maxWidth: 1600, transparentBackground: false },
  partner: { ratios: [{ id: 'standard', width: 4, height: 3 }, { id: 'square', width: 1, height: 1 }], maxWidth: 400, transparentBackground: true },
  avatar: { ratios: [{ id: 'square', width: 1, height: 1 }], maxWidth: 512, transparentBackground: true },
};

/** Valores de los controles. */
export const IMAGE_EDIT_LIMITS = {
  /** Zoom mínimo: por debajo de 1 la foto no llena el marco (queda margen transparente, útil para logos). */
  zoomMin: 0.25,
  zoomMax: 4,
  zoomStep: 0.05,
  /** Brillo y contraste en porcentaje (100 = sin cambio). */
  toneMin: 50,
  toneMax: 150,
  toneStep: 1,
  toneDefault: 100,
  /** Quitar fondo liso: 0 lo apaga; 100 admite colores bastante distintos del fondo. */
  bgToleranceMax: 100,
  bgToleranceStep: 1,
  bgToleranceDefault: 30,
  /** Distancia de color (0–441) que equivale a la tolerancia máxima. PROPUESTA (ajustable). */
  bgMaxDistance: 120,
  /** Ancho del contorno suave, como fracción de la distancia admitida. */
  bgFeather: 0.5,
  /** Desplazamiento con teclado, como fracción del marco. */
  panKeyStep: 0.02,
  /** Zoom con teclado (+ y −). */
  zoomKeyStep: 0.1,
} as const;

export const IMAGE_EDIT_ROTATION_STEP = 90;
export const IMAGE_EDIT_FULL_TURN = 360;

/** Formato y calidades de salida (de mejor a menor) hasta que el archivo cabe en el límite de peso. */
export const IMAGE_EDIT_OUTPUT = {
  mimeType: 'image/webp',
  extension: 'webp',
  /** Formatos que el navegador puede entregar si no sabe codificar WebP (también los admite el servidor). */
  fallbacks: [
    { mimeType: 'image/png', extension: 'png' },
    { mimeType: 'image/jpeg', extension: 'jpg' },
  ],
  qualities: [0.9, 0.8, 0.7, 0.55, 0.4],
  /** Si ninguna calidad cabe, se reduce el tamaño por este factor y se vuelve a intentar. */
  shrinkFactor: 0.75,
  maxShrinks: 3,
} as const;

/** Ancho de la vista previa en píxeles lógicos (el lienzo se escala por CSS al espacio disponible). */
export const IMAGE_EDIT_PREVIEW_WIDTH = 640;
