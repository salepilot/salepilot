// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OrderStatusBadge } from '@/features/orders/components/OrderStatusBadge';
import { PaymentStatusBadge } from '@/features/orders/components/PaymentStatusBadge';
import { DeliveryStatus } from '@/features/conversations/components/DeliveryStatus';

describe('Parte 3: iconografía de pedidos y conversaciones', () => {
  it('el estado del pedido se comunica con texto e icono decorativo', () => {
    const { container } = render(<OrderStatusBadge status="shipped" />);
    expect(screen.getByText('Enviado')).toBeInTheDocument();
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('el estado de pago se comunica con texto e icono decorativo', () => {
    const { container } = render(<PaymentStatusBadge status="paid" />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.textContent?.trim().length).toBeGreaterThan(0);
  });

  it('el estado de entrega usa icono decorativo y texto solo para lectores de pantalla', () => {
    const { container } = render(<DeliveryStatus status="read" />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('.sr-only')?.textContent).toBeTruthy();
  });
});
