import type { Contact } from '@/shared/api';
import { createMoney, type Money } from '@/shared/api/money';

export interface ContactViewModel {
  id: string;
  name: string;
  phone: string;
  email?: string | undefined;
  city?: string | undefined;
  tags: string[];
  channel?: 'whatsapp' | 'instagram' | 'messenger' | 'web_chat' | undefined;
  totalOrders: number;
  totalSpent: Money;
  lastContactAt?: Date | undefined;
  notes?: string | undefined;
  createdAt: Date;
}

export const mapContactDtoToViewModel = (dto: Contact): ContactViewModel => {
  const d = dto as any;
  const currency = 'COP';

  return {
    id: dto.id,
    name: dto.fullName || d.name || 'Contacto',
    phone: dto.phone,
    ...(dto.email ? { email: dto.email } : {}),
    ...(d.city ? { city: d.city } : {}),
    tags: dto.tags || [],
    channel: (dto.channel as any) || 'whatsapp',
    totalOrders: dto.totalOrdersCount || d.totalOrders || 0,
    totalSpent: createMoney(dto.totalSpentCop || d.totalSpent || 0, currency),
    ...(d.lastContactAt ? { lastContactAt: new Date(d.lastContactAt) } : {}),
    ...(dto.notes ? { notes: dto.notes } : {}),
    createdAt: new Date(dto.createdAt || Date.now()),
  };
};
