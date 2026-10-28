import type { components } from '@/shared/api';
import { createMoney, type Money } from '@/shared/api/money';

type ContactDto = components['schemas']['Contact'];

export interface ContactViewModel {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  /** Valor del servidor (p. ej. "whatsapp"); la etiqueta visible sale de CONTACT_CHANNEL_LABEL. */
  channel: string;
  tags: string[];
  notes: string | null;
  totalOrders: number;
  totalSpent: Money;
  createdAt: Date;
}

export const mapContactDtoToViewModel = (dto: ContactDto): ContactViewModel => ({
  id: dto.id,
  name: dto.fullName,
  phone: dto.phone,
  email: dto.email ?? null,
  channel: dto.channel,
  tags: dto.tags,
  notes: dto.notes ?? null,
  totalOrders: dto.totalOrdersCount,
  totalSpent: createMoney(dto.totalSpentCop),
  createdAt: new Date(dto.createdAt),
});
