import type { DraftVersion, DraftVersionsLabels } from '@salepilot/ui/organisms/DraftVersionsSheet';
import type { EditorTourLabels, EditorTourStep } from '@salepilot/ui/organisms/EditorTour';

/** Datos de muestra de organismos y plantillas. El texto es contenido de ejemplo, no copy de producto. */
export const SAMPLE_ACCORDION_ITEMS = [
  { id: 'a1', title: 'Primera pregunta de muestra', content: 'Respuesta de muestra con el texto necesario para ver cómo se despliega el panel.' },
  { id: 'a2', title: 'Segunda pregunta de muestra', content: 'Otra respuesta de muestra, algo más larga, que debe romper en varias líneas sin desbordar el contenedor a 360 px de ancho.' },
  { id: 'a3', title: 'Tercera pregunta de muestra', content: 'Última respuesta de muestra.' },
] as const;

export const SAMPLE_TAB_IDS = ['summary', 'details', 'history'] as const;
export const SAMPLE_TAB_LABELS = { summary: 'Resumen', details: 'Detalle', history: 'Historial' } as const;

export const SAMPLE_TOAST_TYPES = ['success', 'error', 'warning', 'info'] as const;
export const SAMPLE_TOAST_MESSAGES = {
  success: 'Cambios guardados',
  error: 'No pudimos completar la acción',
  warning: 'Revisa los datos antes de continuar',
  info: 'Hay una novedad de muestra',
} as const;

export const SAMPLE_DIALOG_WIDTHS = ['sm', 'md', 'lg'] as const;
export const SAMPLE_SHEET_POSITIONS = ['bottom', 'right'] as const;

export const SAMPLE_DRAFT_STATES = ['data', 'loading', 'empty', 'error'] as const;
export type SampleDraftState = (typeof SAMPLE_DRAFT_STATES)[number];
export const SAMPLE_DRAFT_STATE_LABELS: Record<SampleDraftState, string> = {
  data: 'Con versiones',
  loading: 'Cargando',
  empty: 'Sin versiones',
  error: 'Con error',
};
export const SAMPLE_DRAFT_VERSIONS: DraftVersion[] = [
  { id: 'v3', publishedAt: '2026-11-18T15:30:00-05:00', publishedByName: 'Laura Gómez', isCurrent: true },
  { id: 'v2', publishedAt: '2026-11-10T09:05:00-05:00', publishedByName: 'Camilo Pérez', isCurrent: false },
  { id: 'v1', publishedAt: '2026-11-02T18:40:00-05:00', publishedByName: 'Laura Gómez', isCurrent: false },
];
export const SAMPLE_DRAFT_LABELS: DraftVersionsLabels = {
  title: 'Versiones publicadas',
  description: 'Restaura una versión anterior como borrador.',
  offline: 'Sin conexión',
  loading: 'Cargando versiones',
  errorTitle: 'No pudimos cargar las versiones',
  errorMessage: 'Inténtalo de nuevo en unos segundos.',
  emptyTitle: 'Aún no hay versiones',
  emptyMessage: 'Cuando publiques aparecerán aquí.',
  current: 'Actual',
  publishedBy: (name) => `Publicada por ${name}`,
  restoreFrom: (date) => `Restaurar la del ${date}`,
  confirmTitle: 'Restaurar versión',
  confirmMessage: (date) => `El borrador actual se sustituirá por la versión del ${date}.`,
  confirmAction: 'Restaurar',
  cancel: 'Cancelar',
  restoreError: 'No pudimos restaurar',
  restoreConflictMessage: 'Hubo un cambio mientras restaurabas.',
  restoreNotFoundMessage: 'La versión ya no existe.',
  restoreErrorMessage: 'Inténtalo de nuevo.',
};

export const SAMPLE_TOUR_TARGET_ID = 'uilab-tour-target';
export const SAMPLE_TOUR_STEPS: readonly EditorTourStep[] = [
  { id: 's1', target: `#${SAMPLE_TOUR_TARGET_ID}`, title: 'Primer paso de muestra', body: 'Señala el elemento al que se refiere la explicación.' },
  { id: 's2', target: `#${SAMPLE_TOUR_TARGET_ID}`, title: 'Segundo paso de muestra', body: 'Cada paso puede apuntar a una zona distinta de la pantalla.', optional: true },
];
export const SAMPLE_TOUR_LABELS: EditorTourLabels = {
  progress: (current, total) => `Paso ${current} de ${total}`,
  skip: 'Omitir',
  previous: 'Anterior',
  next: 'Siguiente',
  finish: 'Terminar',
};

export const SAMPLE_FILTER_CHIPS = ['Activos', 'Este mes'] as const;
export const SAMPLE_IMAGE_EDITOR_MAX_BYTES = 2 * 1024 * 1024;
export const SAMPLE_EDITOR_TASK_ID = 'sample-task';
