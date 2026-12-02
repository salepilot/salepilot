import { ApiError } from '@/shared/api';
import type { IconName } from '@salepilot/ui';
import type { CpRole } from '@salepilot/auth-rbac';
import type { CpEnvironment } from '@/shared/config';

/** Capas del Laboratorio, en el orden de la navegación (Atomic Design, más la tienda y el Control Plane). */
export const LAB_LAYERS = ['atoms', 'molecules', 'organisms', 'templates', 'shop', 'controlPlane'] as const;
export type LabLayer = (typeof LAB_LAYERS)[number];

/** Capa de Atomic Design dentro de la tienda (el comercio vive en `packages/ui/src/commerce`). */
export type ShopTier = 'atoms' | 'molecules' | 'organisms' | 'templates';

export const LAB_LAYER_ICONS: Record<LabLayer, IconName> = {
  atoms: 'Shapes',
  molecules: 'Layers',
  organisms: 'LayoutDashboard',
  templates: 'Table2',
  shop: 'Store',
  controlPlane: 'ShieldCheck',
};

export const LAB_BUTTON_VARIANTS = ['primary', 'secondary', 'danger', 'outline', 'ghost'] as const;
export const LAB_BUTTON_SIZES = ['sm', 'md', 'lg'] as const;
export const LAB_SAMPLE_ROLES: readonly CpRole[] = ['SUPER_ADMIN', 'DESIGN_ADMIN'];
export const LAB_ENVIRONMENTS: readonly CpEnvironment[] = ['production', 'staging', 'sandbox', 'development'];

export const LAB_REQUEST_ID = 'req_8f3a21c4d9';
export const LAB_SAMPLE_ID = 'tnt_01HZX3K9QW';
export const LAB_SAMPLE_DATE = '2026-11-18';

/** Error de servidor de muestra: lleva `requestId` para ver cómo se muestra (nunca el mensaje crudo). */
export const LAB_SERVER_ERROR = new ApiError(500, 'internal_error', 'sample', LAB_REQUEST_ID);
