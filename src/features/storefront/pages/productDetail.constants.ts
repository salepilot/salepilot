import type { IconName } from '@/shared/ui';

/**
 * Tope de unidades por pedido cuando el servidor no informa existencias. PROPUESTA (ajustable): 99. Es solo
 * comodidad de la interfaz; el servidor valida y un 409 informa si no alcanza.
 */
export const STOCK_FALLBACK_MAX_QUANTITY = 99;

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
