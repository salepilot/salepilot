export interface RoiInputs {
  /** Chats que recibe el negocio al mes. */
  chats: number;
  /** Valor promedio de un pedido, en COP. */
  ticketCop: number;
  /** Porcentaje de chats que hoy terminan en compra. */
  closeRatePct: number;
  /** Mejora relativa del cierre en el escenario, en porcentaje. */
  improvementPct: number;
}

export interface RoiResult {
  currentOrders: number;
  extraOrders: number;
  currentSalesCop: number;
  extraSalesCop: number;
}

const PERCENT = 100;
const atLeastZero = (value: number): number => (Number.isFinite(value) ? Math.max(0, value) : 0);

/** Escenario de ventas por chat: pedidos y ventas actuales, y lo que sumaría la mejora de cierre indicada. */
export const calculateRoi = ({ chats, ticketCop, closeRatePct, improvementPct }: RoiInputs): RoiResult => {
  const currentOrders = (atLeastZero(chats) * atLeastZero(closeRatePct)) / PERCENT;
  const extraOrders = (currentOrders * atLeastZero(improvementPct)) / PERCENT;
  const ticket = atLeastZero(ticketCop);
  return {
    currentOrders,
    extraOrders,
    currentSalesCop: currentOrders * ticket,
    extraSalesCop: extraOrders * ticket,
  };
};
