import { IMAGE_EDIT_FULL_TURN, IMAGE_EDIT_LIMITS, IMAGE_EDIT_ROTATION_STEP } from './imageEditor.constants';

/** Estado de la edición. El desplazamiento es una fracción del marco (0 = centrada). */
export interface ImageEdit {
  zoom: number;
  panX: number;
  panY: number;
  /** Múltiplo de 90. */
  rotation: number;
  flipX: boolean;
  brightness: number;
  contrast: number;
  /** Quitar fondo liso: 0 = apagado. */
  bgTolerance: number;
  /** Color del fondo (0xRRGGBB) que se quita; `null` hasta que se elige o se toma de las esquinas. */
  bgColor: number | null;
}

export interface Size {
  width: number;
  height: number;
}

export const INITIAL_IMAGE_EDIT: ImageEdit = {
  zoom: 1,
  panX: 0,
  panY: 0,
  rotation: 0,
  flipX: false,
  brightness: IMAGE_EDIT_LIMITS.toneDefault,
  contrast: IMAGE_EDIT_LIMITS.toneDefault,
  bgTolerance: 0,
  bgColor: null,
};

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** `baseline` es el estado de partida del editor: para un logo puede incluir el zoom que muestra la imagen completa. */
export const isEditDirty = (edit: ImageEdit, baseline: ImageEdit = INITIAL_IMAGE_EDIT): boolean =>
  (Object.keys(INITIAL_IMAGE_EDIT) as (keyof ImageEdit)[]).some((key) => edit[key] !== baseline[key]);

/** Dimensiones de la foto ya girada. */
export const rotatedSize = (source: Size, rotation: number): Size =>
  rotation % (IMAGE_EDIT_ROTATION_STEP * 2) === IMAGE_EDIT_ROTATION_STEP
    ? { width: source.height, height: source.width }
    : source;

/** Escala con la que la foto llena el marco sin dejar huecos (zoom = 1). */
export const coverScale = (source: Size, rotation: number, frame: Size): number => {
  const rotated = rotatedSize(source, rotation);
  return Math.max(frame.width / rotated.width, frame.height / rotated.height);
};

/** Escala con la que la foto cabe entera dentro del marco (puede dejar márgenes). */
export const containScale = (source: Size, rotation: number, frame: Size): number => {
  const rotated = rotatedSize(source, rotation);
  return Math.min(frame.width / rotated.width, frame.height / rotated.height);
};

/** Zoom que muestra la foto completa dentro del marco (≤ 1). */
export const containZoom = (source: Size, rotation: number, frame: Size): number =>
  containScale(source, rotation, frame) / coverScale(source, rotation, frame);

/** Proporción del catálogo más cercana a la de la foto; los logos anchos no se recortan por defecto. */
export const closestRatio = (
  source: Size,
  ratios: readonly { id: string; width: number; height: number }[],
): string => {
  const sourceAspect = source.width / source.height;
  return ratios.reduce(
    (best, item) => {
      const distance = Math.abs(Math.log(item.width / item.height / sourceAspect));
      return distance < best.distance ? { id: item.id, distance } : best;
    },
    { id: ratios[0]?.id ?? '', distance: Number.POSITIVE_INFINITY },
  ).id;
};

/** Limita el desplazamiento para que la foto no deje un borde vacío cuando llena el marco. */
export const clampPan = (edit: ImageEdit, source: Size, frame: Size): ImageEdit => {
  const rotated = rotatedSize(source, edit.rotation);
  const scale = coverScale(source, edit.rotation, frame) * edit.zoom;
  const limitX = Math.max(0, (rotated.width * scale - frame.width) / 2 / frame.width);
  const limitY = Math.max(0, (rotated.height * scale - frame.height) / 2 / frame.height);
  return { ...edit, panX: clamp(edit.panX, -limitX, limitX), panY: clamp(edit.panY, -limitY, limitY) };
};

/** Gira 90° y recentra la foto. */
export const rotateEdit = (edit: ImageEdit, direction: 1 | -1, source: Size, frame: Size): ImageEdit =>
  clampPan(
    {
      ...edit,
      rotation: (edit.rotation + direction * IMAGE_EDIT_ROTATION_STEP + IMAGE_EDIT_FULL_TURN) % IMAGE_EDIT_FULL_TURN,
      panX: 0,
      panY: 0,
    },
    source,
    frame,
  );

/** Tamaño del marco (salida o vista previa) para una proporción y un ancho dados. */
export const frameSize = (ratio: Size, width: number): Size => ({
  width: Math.round(width),
  height: Math.round((width * ratio.height) / ratio.width),
});

/** Filtro con brillo y contraste, para el lienzo. */
export const toneFilter = (edit: Pick<ImageEdit, 'brightness' | 'contrast'>): string =>
  `brightness(${edit.brightness}%) contrast(${edit.contrast}%)`;
