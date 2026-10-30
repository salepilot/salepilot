import { describe, expect, it } from 'vitest';
import { calculateRoi } from '@/app/pages/landing/roi.model';
import { ROI_REFERENCE_TICKET_COP } from '@/app/pages/landing/roi.constants';

describe('Calculadora de ventas de la landing', () => {
  it('deriva el ticket de referencia de las ventas y transacciones de 2025 (CCCE vía Branch)', () => {
    expect(ROI_REFERENCE_TICKET_COP).toBe(212_400);
  });

  it('calcula pedidos y ventas actuales y adicionales con las variables indicadas', () => {
    const result = calculateRoi({ chats: 1000, ticketCop: 200_000, closeRatePct: 5, improvementPct: 20 });
    expect(result.currentOrders).toBe(50);
    expect(result.extraOrders).toBe(10);
    expect(result.currentSalesCop).toBe(10_000_000);
    expect(result.extraSalesCop).toBe(2_000_000);
  });

  it('sin mejora no suma ventas y trata valores inválidos como cero', () => {
    expect(calculateRoi({ chats: 800, ticketCop: 212_400, closeRatePct: 3, improvementPct: 0 }).extraSalesCop).toBe(0);
    expect(calculateRoi({ chats: Number.NaN, ticketCop: -5, closeRatePct: 3, improvementPct: 10 })).toEqual({
      currentOrders: 0,
      extraOrders: 0,
      currentSalesCop: 0,
      extraSalesCop: 0,
    });
  });
});
