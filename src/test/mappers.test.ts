/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from 'vitest';
import { mapOrderDtoToViewModel } from '@/features/orders/api/mappers';
import { mapConversationDtoToViewModel, mapMessageDtoToViewModel } from '@/features/conversations/api/mappers';
import { mapContactDtoToViewModel } from '@/features/contacts/api/mappers';
import { mapPlanDtoToViewModel, mapSubscriptionDtoToViewModel } from '@/features/billing/api/mappers';
import { mapCart, mapProductSummary } from '@/shared/commerce/mappers';
import { isMoney } from '@/shared/api/money';

describe('DTO to ViewModel Mappers', () => {
  it('mapOrderDtoToViewModel converts dates to Date and amounts to Money', () => {
    const vm = mapOrderDtoToViewModel({
      id: 'ord_123',
      orderNumber: 'PED-123456',
      contactId: 'con_1',
      contactName: 'Juan Pérez',
      contactPhone: '+573001112233',
      orderStatus: 'confirmed',
      paymentStatus: 'paid',
      items: [],
      subtotalCop: 126050,
      taxAmountCop: 23950,
      shippingCostCop: 0,
      totalCop: 150000,
      shippingAddress: { addressLine: 'Calle 1', city: 'Bogotá D.C.', department: 'Cundinamarca' },
      paymentMethodKind: 'hosted_redirect',
      createdAt: '2026-10-25T14:30:00.000Z',
      paidAt: '2026-10-25T14:35:00.000Z',
      termsAcceptedAt: '2026-10-25T14:30:00.000Z',
      dataProcessingAcceptedAt: '2026-10-25T14:30:00.000Z',
      policiesVersion: 2,
    });
    expect(vm.id).toBe('ord_123');
    expect(vm.createdAt).toBeInstanceOf(Date);
    expect(vm.createdAt.toISOString()).toBe('2026-10-25T14:30:00.000Z');
    expect(vm.paidAt?.toISOString()).toBe('2026-10-25T14:35:00.000Z');
    expect(vm.termsAcceptedAt?.toISOString()).toBe('2026-10-25T14:30:00.000Z');
    expect(vm.dataProcessingAcceptedAt?.toISOString()).toBe('2026-10-25T14:30:00.000Z');
    expect(vm.policiesVersion).toBe(2);
    expect(isMoney(vm.total)).toBe(true);
    expect(vm.total.amount).toBe(150000);
    expect(vm.total.currency).toBe('COP');
  });

  it('mapConversationDtoToViewModel and mapMessageDtoToViewModel convert dates to Date', () => {
    const convDto = {
      id: 'conv_123',
      contactId: 'con_1',
      contactName: 'María Gomez',
      contactPhone: '+573001112233',
      channel: 'whatsapp' as const,
      status: 'bot_active' as const,
      unreadCount: 2,
      lastMessageAt: '2026-10-25T10:00:00.000Z',
      lastMessagePreview: 'Hola',
      lastMessageDirection: 'inbound' as const,
      handoffDeferred: true,
      callbackAvailable: true,
      callbackRequestedAt: '2026-10-26T09:00:00.000Z',
      callbackPreferredAt: '2026-10-27T10:00:00.000Z',
      whatsappWindowEndsAt: '2026-10-26T10:00:00.000Z',
      tags: [],
    };
    const convVm = mapConversationDtoToViewModel(convDto);
    expect(convVm.lastMessageAt).toBeInstanceOf(Date);
    expect(convVm.handoffDeferred).toBe(true);
    expect(convVm.callbackAvailable).toBe(true);
    expect(convVm.callbackRequestedAt).toBeInstanceOf(Date);
    expect(convVm.callbackPreferredAt).toBeInstanceOf(Date);
    expect(convVm.whatsappWindowEndsAt).toBeInstanceOf(Date);

    const msgDto = {
      id: 'msg_1',
      conversationId: 'conv_123',
      direction: 'inbound' as const,
      author: 'customer' as const,
      type: 'text' as const,
      content: 'Hola',
      createdAt: '2026-10-25T10:00:00.000Z',
    };
    const msgVm = mapMessageDtoToViewModel(msgDto);
    expect(msgVm.createdAt).toBeInstanceOf(Date);
  });

  it('mapContactDtoToViewModel converts dates to Date', () => {
    const dto = {
      id: 'con_5001',
      fullName: 'Carlos Rojas',
      email: 'carlos@ejemplo.co',
      phone: '+573001112233',
      channel: 'whatsapp',
      tags: ['VIP'],
      notes: null,
      totalOrdersCount: 2,
      totalSpentCop: 170000,
      createdAt: '2026-10-20T08:00:00.000Z',
    };
    const vm = mapContactDtoToViewModel(dto);
    expect(vm.createdAt).toBeInstanceOf(Date);
    expect(vm.name).toBe('Carlos Rojas');
    expect(vm.notes).toBeNull();
    expect(vm.totalOrders).toBe(2);
    expect(vm.totalSpent.amount).toBe(170000);
  });

  it('mapPlanDtoToViewModel and mapSubscriptionDtoToViewModel convert money and dates', () => {
    const planDto = {
      id: 'plan_pro',
      name: 'Pro',
      priceCopMonth: 18000000,
      priceCopYear: 180000000,
      features: { 'bot.simulator': true },
      limits: { messages_month: 5000, channels: 5, seats: 5, connectors: 5, ai_tokens: 100000 },
    };
    const planVm = mapPlanDtoToViewModel(planDto as any);
    expect(isMoney(planVm.priceMonthly)).toBe(true);
    expect(planVm.priceMonthly.amount).toBe(18000000);

    const subDto = {
      plan: 'pro' as const,
      status: 'trialing' as const,
      trialEndsAt: '2026-11-05T00:00:00.000Z',
      serverTime: '2026-10-25T12:00:00.000Z',
    };
    const subVm = mapSubscriptionDtoToViewModel(subDto as any);
    expect(subVm.serverTime).toBeInstanceOf(Date);
    expect(subVm.trialEndsAt).toBeInstanceOf(Date);
  });

  it('mapProductSummary keeps the contract fields and formats the price as COP', () => {
    const summary = mapProductSummary({
      id: 'prd_100',
      name: 'Camiseta de Algodón',
      slug: 'camiseta-algodon',
      priceCop: 50000,
      previousPriceCop: 70000,
      isAvailable: true,
      imageUrl: 'https://cdn.ejemplo.co/camiseta.jpg',
    });
    expect(isMoney(summary.price)).toBe(true);
    expect(summary.price.amount).toBe(50000);
    expect(summary.price.currency).toBe('COP');
    expect(summary.previousPrice?.amount).toBe(70000);
    expect(summary.slug).toBe('camiseta-algodon');
  });

  it('mapCart conserva la miniatura y el slug de la línea, y cae al producto si faltan', () => {
    const cart = mapCart({
      id: 'cart_1',
      lines: [
        {
          itemId: 'item_1',
          productId: 'prd_1',
          productName: 'Camiseta',
          productSlug: 'camiseta',
          imageUrl: 'https://cdn.ejemplo.co/camiseta.jpg',
          quantity: 1,
          unitPriceCop: 50000,
          totalPriceCop: 50000,
        },
        {
          itemId: 'item_2',
          productId: 'prd_2',
          productName: 'Gorra',
          quantity: 1,
          unitPriceCop: 30000,
          totalPriceCop: 30000,
        },
      ],
      subtotalCop: 67227,
      taxAmountCop: 12773,
      totalCop: 80000,
      warnings: [],
    } as any);

    expect(cart.lines[0]).toMatchObject({ productSlug: 'camiseta', imageUrl: 'https://cdn.ejemplo.co/camiseta.jpg' });
    expect(cart.lines[1]).toMatchObject({ productSlug: 'prd_2', imageUrl: undefined });
  });
});
