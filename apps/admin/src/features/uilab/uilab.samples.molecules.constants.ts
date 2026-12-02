import type { SubscriptionChipStatus } from '@salepilot/ui/molecules/SubscriptionStatusChip';

/** Datos de muestra de las moléculas (identificadores de variante y contenido de ejemplo). */
export const SAMPLE_ALERT_VARIANTS = ['info', 'success', 'warning', 'danger'] as const;
export const SAMPLE_NOTICE_TONES = ['info', 'success', 'warning', 'danger', 'neutral', 'subtle'] as const;
export const SAMPLE_CHAT_TONES = ['surface', 'brand', 'info'] as const;
export const SAMPLE_CHAT_SIZES = ['page', 'compact'] as const;
export const SAMPLE_TOOLTIP_POSITIONS = ['top', 'bottom', 'left', 'right'] as const;
export const SAMPLE_MONEY_SIZES = ['sm', 'md', 'lg', 'xl'] as const;
export const SAMPLE_MONEY_MODES = ['exact', 'compact'] as const;
export const SAMPLE_MONEY_AMOUNTS = { price: 289900, large: 1234567890 } as const;
export const SAMPLE_HEADING_LEVELS = ['h2', 'h3'] as const;
export const SAMPLE_MASKED_TYPES = ['phone', 'email', 'text'] as const;
export const SAMPLE_SUBSCRIPTION_STATUSES: readonly SubscriptionChipStatus[] = ['trialing', 'trial_expired', 'active', 'past_due', 'canceled', 'free'];
export const SAMPLE_SUBSCRIPTION_LABELS: Record<SubscriptionChipStatus, string> = {
  trialing: 'Prueba gratuita',
  trial_expired: 'Prueba vencida',
  active: 'Plan activo',
  past_due: 'Pago vencido',
  canceled: 'Cancelado',
  free: 'Plan gratuito',
};
export const SAMPLE_SEGMENT_OPTIONS = [
  { value: 'month', label: 'Mensual' },
  { value: 'year', label: 'Anual' },
] as const;
export const SAMPLE_SEGMENT_VIEWS = [
  { value: 'list', label: 'Lista' },
  { value: 'grid', label: 'Cuadrícula' },
  { value: 'chart', label: 'Gráfica' },
] as const;
export const SAMPLE_USAGE = {
  unit: 'productos',
  ok: { used: 12, limit: 100, percentage: 12, remaining: 88 },
  warning: { used: 85, limit: 100, percentage: 85, remaining: 15 },
  full: { used: 100, limit: 100, percentage: 100, remaining: 0 },
  /** Más allá del límite: la barra se topa en 100 y el texto dice el valor real (150 %). */
  over: { used: 150, limit: 100, percentage: 100, remaining: 0 },
} as const;
export const SAMPLE_STAT = {
  label: 'Ventas del mes',
  amount: 128450000,
  count: 1280,
  trend: { value: '+12 %', direction: 'up', sentiment: 'good', caption: 'frente al mes anterior' },
  trendDown: { value: '-4 %', direction: 'down', sentiment: 'bad', caption: 'frente al mes anterior' },
} as const;
export const SAMPLE_CHAT_STATUS = 'Leído';
export const SAMPLE_IMAGE_UPLOAD_ALT = 'Foto del producto de muestra';
export const SAMPLE_PAGINATION_MORE = { current: 1, total: 4 } as const;
export const SAMPLE_ICON_BUTTONS = [
  { label: 'Buscar', icon: 'Search' },
  { label: 'Agregar', icon: 'Plus' },
  { label: 'Guardar', icon: 'Save' },
  { label: 'Eliminar', icon: 'Trash2' },
  { label: 'Actualizar', icon: 'RefreshCw' },
] as const;
