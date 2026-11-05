import type { IconName } from '@/shared/ui';

/** Iconos de las políticas destacadas en la ficha del producto. */
export const POLICY_ICONS = {
  returns: 'RotateCcw',
  warranty: 'ShieldCheck',
} as const satisfies Record<string, IconName>;

/** Políticas que se resumen en la ficha; el enlace abre la política completa. */
export const PRODUCT_POLICY_KEYS = {
  returns: 'returns',
  warranty: 'warranty',
} as const;
