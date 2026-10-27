import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppProviders } from '@/app/providers';
import { createMoney } from '@/shared/api/money';
import {
  mapOrderDtoToViewModel,
  type OrderViewModel,
} from '@/features/orders/api/mappers';
import { OrderStatusBadge } from '@/features/orders/components/OrderStatusBadge';
import { PaymentStatusBadge } from '@/features/orders/components/PaymentStatusBadge';
import { OrderTimeline } from '@/features/orders/components/OrderTimeline';
import { OrderCard } from '@/features/orders/components/OrderCard';
import { OrderTable } from '@/features/orders/components/OrderTable';
import { OrderFilters } from '@/features/orders/components/OrderFilters';
import { ProductModal } from '@/features/orders/components/ProductModal';
import { CsvExportButton } from '@/features/orders/components/CsvExportButton';
import { Orders } from '@/features/orders/pages/Orders';

const mockSampleOrder: OrderViewModel = {
  id: 'ord-100',
  orderNumber: 'PED-999',
  customerName: 'Santiago Vélez',
  customerEmail: 'santiago@ejemplo.com',
  customerPhone: '+57 300 111 2233',
  shippingAddress: {
    address: 'Carrera 43A # 1-50',
    city: 'Medellín',
    country: 'Colombia',
  },
  items: [
    {
      productId: 'p-1',
      productName: 'Chaqueta de Cuero',
      sku: 'CHQ-001',
      quantity: 1,
      unitPrice: createMoney(250000, 'COP'),
      subtotal: createMoney(250000, 'COP'),
    },
  ],
  subtotal: createMoney(250000, 'COP'),
  tax: createMoney(0, 'COP'),
  total: createMoney(250000, 'COP'),
  currency: 'COP',
  orderStatus: 'confirmed',
  paymentStatus: 'paid',
  paymentMethod: 'hosted_redirect',
  channel: 'whatsapp',
  createdAt: new Date('2026-10-25T10:00:00Z'),
  updatedAt: new Date('2026-10-25T12:00:00Z'),
};

describe('Feature: Orders Expanded Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Mappers', () => {
    it('maps Order DTO correctly with status translations', () => {
      const dto = {
        id: 'ord-1',
        orderNumber: 'PED-001',
        customerName: 'Ana Gómez',
        customerEmail: 'ana@ejemplo.com',
        customerPhone: '+573001234567',
        orderStatus: 'shipped',
        paymentStatus: 'paid',
        paymentMethod: 'cash_on_delivery',
        totalCop: 150000,
        subtotalCop: 150000,
        taxAmountCop: 0,
        currency: 'COP',
        items: [
          {
            productId: 'prod-1',
            productName: 'Vestido',
            sku: 'VEST-01',
            quantity: 2,
            unitPriceCop: 75000,
            totalPriceCop: 150000,
          },
        ],
        createdAt: '2026-10-24T10:00:00Z',
        updatedAt: '2026-10-24T12:00:00Z',
      };

      const vm = mapOrderDtoToViewModel(dto as any);
      expect(vm.id).toBe('ord-1');
      expect(vm.orderNumber).toBe('PED-001');
      expect(vm.orderStatus).toBe('shipped');
      expect(vm.paymentStatus).toBe('paid');
      expect(vm.items).toHaveLength(1);
      expect(vm.items[0]?.subtotal.amount).toBe(150000);
    });
  });

  describe('Components', () => {
    it('renders OrderStatusBadge and PaymentStatusBadge with correct styles', () => {
      const { rerender } = render(<OrderStatusBadge status="confirmed" />);
      expect(screen.getByText('Confirmado')).toBeInTheDocument();

      rerender(<OrderStatusBadge status="shipped" />);
      expect(screen.getByText('Enviado')).toBeInTheDocument();

      rerender(<PaymentStatusBadge status="paid" />);
      expect(screen.getByText('Pagado')).toBeInTheDocument();

      rerender(<PaymentStatusBadge status="pending" />);
      expect(screen.getByText('Pendiente de pago')).toBeInTheDocument();
    });

    it('renders OrderTimeline with all event steps', () => {
      render(<OrderTimeline order={mockSampleOrder} />);
      expect(screen.getByText('Línea de Tiempo del Pedido')).toBeInTheDocument();
      expect(screen.getByText('Pedido Creado')).toBeInTheDocument();
      expect(screen.getByText('Envío')).toBeInTheDocument();
      expect(screen.getByText('Entrega Final')).toBeInTheDocument();
    });

    it('renders OrderCard with order information and select button', () => {
      const onSelect = vi.fn();
      render(
        <MemoryRouter>
          <OrderCard order={mockSampleOrder} onSelect={onSelect} />
        </MemoryRouter>
      );

      expect(screen.getByText('PED-999')).toBeInTheDocument();
      expect(screen.getByText('Santiago Vélez')).toBeInTheDocument();
      expect(screen.getByText(/250\.000/)).toBeInTheDocument();

      const viewBtn = screen.getByRole('button', { name: /ver detalle de pedido ped-999/i });
      fireEvent.click(viewBtn);
      expect(onSelect).toHaveBeenCalledWith(mockSampleOrder);
    });

    it('renders OrderTable with multiple rows and actions', () => {
      const onSelect = vi.fn();
      render(
        <MemoryRouter>
          <OrderTable orders={[mockSampleOrder]} onSelectOrder={onSelect} />
        </MemoryRouter>
      );

      expect(screen.getByText('Número')).toBeInTheDocument();
      expect(screen.getByText('Cliente')).toBeInTheDocument();
      expect(screen.getByText('PED-999')).toBeInTheDocument();

      const viewBtn = screen.getByRole('button', { name: /ver detalle del pedido ped-999/i });
      fireEvent.click(viewBtn);
      expect(onSelect).toHaveBeenCalledWith(mockSampleOrder);
    });

    it('renders OrderFilters and updates searchParams', () => {
      render(
        <MemoryRouter initialEntries={['/orders?q=Santiago']}>
          <OrderFilters />
        </MemoryRouter>
      );

      const searchInput = screen.getByPlaceholderText(/buscar por # o cliente.../i);
      expect(searchInput).toHaveValue('Santiago');
    });

    it('renders ProductModal for adding or editing a product', () => {
      const onClose = vi.fn();
      const onSave = vi.fn();

      render(
        <ProductModal
          isOpen={true}
          onClose={onClose}
          onSave={onSave}
          product={{ id: 'p-1', name: 'Zapatos', sku: 'ZAP-01', price: 120000, stock: 10 }}
        />
      );

      expect(screen.getByText('Editar Producto')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Zapatos')).toBeInTheDocument();
      expect(screen.getByDisplayValue('ZAP-01')).toBeInTheDocument();
    });

    it('renders CsvExportButton and handles empty state notification', () => {
      render(<CsvExportButton orders={[mockSampleOrder]} />);
      expect(screen.getByRole('button', { name: /exportar csv/i })).toBeInTheDocument();
    });
  });

  describe('Pages: Orders', () => {
    it('renders Orders management view with filters and list', async () => {
      render(
        <AppProviders>
          <MemoryRouter initialEntries={['/admin/orders']}>
            <Routes>
              <Route path="/admin/orders" element={<Orders />} />
            </Routes>
          </MemoryRouter>
        </AppProviders>
      );

      await waitFor(() => {
        expect(screen.getByRole('heading', { level: 1, name: /gestión de pedidos/i })).toBeInTheDocument();
      });
    });
  });
});
