import { panelPath } from '@/shared/navigation';
/** Rutas internas de Pedidos (identificadores, no texto visible). */
export const ORDERS_PATH = panelPath.orders();
export const orderDetailPath = (id: string): string => panelPath.order(id);
