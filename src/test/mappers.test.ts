/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect } from 'vitest';
import { mapOrderDtoToViewModel } from '@/features/orders/api/mappers';
import { mapConversationDtoToViewModel, mapMessageDtoToViewModel } from '@/features/conversations/api/mappers';
import { mapContactDtoToViewModel } from '@/features/contacts/api/mappers';
import { mapPlanDtoToViewModel, mapSubscriptionDtoToViewModel } from '@/features/billing/api/mappers';
import { mapProductDtoToViewModel } from '@/features/storefront/api/mappers';
import { isMoney } from '@/shared/api/money';

describe('DTO to ViewModel Mappers', () => {
  it('mapOrderDtoToViewModel converts dates to Date and amounts to Money', () => {
    const dto = {
      id: 'ord_123',
      orderNumber: 'PED-123456',
      totalCop: 150000,
      orderStatus: 'confirmed' as const,
      paymentStatus: 'paid' as const,
      customerName: 'Juan Pérez',
      createdAt: '2026-10-25T14:30:00.000Z',
    };
    const vm = mapOrderDtoToViewModel(dto as any);
    expect(vm.id).toBe('ord_123');
    expect(vm.createdAt).toBeInstanceOf(Date);
    expect(vm.createdAt.toISOString()).toBe('2026-10-25T14:30:00.000Z');
    expect(isMoney(vm.total)).toBe(true);
    expect(vm.total.amount).toBe(150000);
    expect(vm.total.currency).toBe('COP');
  });

  it('mapConversationDtoToViewModel and mapMessageDtoToViewModel convert dates to Date', () => {
    const convDto = {
      id: 'conv_123',
      contactId: 'con_1',
      contactName: 'María Gomez',
      channel: 'whatsapp' as const,
      status: 'bot_active' as const,
      unreadCount: 2,
      lastActivityAt: '2026-10-25T10:00:00.000Z',
      createdAt: '2026-10-25T09:00:00.000Z',
    };
    const convVm = mapConversationDtoToViewModel(convDto as any);
    expect(convVm.createdAt).toBeInstanceOf(Date);
    expect(convVm.updatedAt).toBeInstanceOf(Date);

    const msgDto = {
      id: 'msg_1',
      conversationId: 'conv_123',
      author: 'client' as const,
      text: 'Hola',
      createdAt: '2026-10-25T10:00:00.000Z',
    };
    const msgVm = mapMessageDtoToViewModel(msgDto as any);
    expect(msgVm.createdAt).toBeInstanceOf(Date);
  });

  it('mapContactDtoToViewModel converts dates to Date', () => {
    const dto = {
      id: 'con_5001',
      fullName: 'Carlos Rojas',
      email: 'carlos@ejemplo.co',
      phone: '+573001112233',
      channel: 'whatsapp' as const,
      tags: ['VIP'],
      createdAt: '2026-10-20T08:00:00.000Z',
    };
    const vm = mapContactDtoToViewModel(dto as any);
    expect(vm.createdAt).toBeInstanceOf(Date);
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

  it('mapProductDtoToViewModel converts prices to Money and createdAt to Date', () => {
    const prodDto = {
      id: 'prod_100',
      title: 'Camiseta de Algodón',
      slug: 'camiseta-algodon',
      description: 'Camiseta cómoda',
      category: 'Ropa',
      price: 50000,
      compareAtPrice: 70000,
      inStock: true,
      stock: 10,
      createdAt: '2026-10-22T10:00:00.000Z',
    };
    const prodVm = mapProductDtoToViewModel(prodDto);
    expect(prodVm.createdAt).toBeInstanceOf(Date);
    expect(isMoney(prodVm.price)).toBe(true);
    expect(prodVm.price.amount).toBe(50000);
    expect(isMoney(prodVm.compareAtPrice!)).toBe(true);
    expect(prodVm.compareAtPrice!.amount).toBe(70000);
  });
});
