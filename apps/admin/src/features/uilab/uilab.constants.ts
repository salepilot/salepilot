import type { IconName } from '@salepilot/ui';
import type { CpRole } from '@salepilot/auth-rbac';
import type { PillTone } from '@/shared/ui';
import type { CpEnvironment } from '@/shared/config';

/** Entradas del laboratorio, en el orden en que se muestran. */
export const LAB_SECTION_IDS = ['actions', 'forms', 'data', 'navigation', 'feedback'] as const;
export type LabSectionId = (typeof LAB_SECTION_IDS)[number];

export const LAB_SECTION_ICONS: Record<LabSectionId, IconName> = {
  actions: 'Play',
  forms: 'Pencil',
  data: 'Table2',
  navigation: 'ArrowLeft',
  feedback: 'Info',
};

export const LAB_BUTTON_VARIANTS = ['primary', 'secondary', 'danger', 'outline', 'ghost'] as const;
export const LAB_BUTTON_SIZES = ['sm', 'md', 'lg'] as const;
export const LAB_ICONS: readonly IconName[] = ['Search', 'Plus', 'Save', 'Trash2', 'RefreshCw', 'Eye', 'Lock'];
export const LAB_SAMPLE_ROLES: readonly CpRole[] = ['SUPER_ADMIN', 'DESIGN_ADMIN'];
export const LAB_ENVIRONMENTS: readonly CpEnvironment[] = ['production', 'staging', 'sandbox', 'development'];

/** Datos de muestra (no son copy de producto ni datos reales). */
export const LAB_TENANTS: readonly { id: string; name: string; plan: string; tone: PillTone }[] = [
  { id: 'tnt_demo_1', name: 'Tienda de muestra', plan: 'Pro', tone: 'success' },
  { id: 'tnt_demo_2', name: 'Negocio de pruebas', plan: 'Gratuito', tone: 'warning' },
  { id: 'tnt_demo_3', name: 'Cafetería con un nombre muy largo que debe cortarse sin desbordar la tabla', plan: 'Business', tone: 'danger' },
];

export const LAB_PAGINATION = { current: 2, total: 5 } as const;
export const LAB_REQUEST_ID = 'req_8f3a21c4d9';
export const LAB_SAMPLE_ID = 'tnt_01HZX3K9QW';
export const LAB_SAMPLE_DATE = '2026-11-18';
