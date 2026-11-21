import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from '@/test/test-utils';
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
import { CatalogProductForm } from '@/features/orders/components/CatalogProductForm';
import { Orders } from '@/features/orders/pages/Orders';
import type { CatalogProduct } from '@/shared/api';

const mockCatalogProduct: CatalogProduct = {
  id: 'p-1',
  title: 'Zapatos',
  slug: 'zapatos',
  descriptionHtml: '',
  status: 'draft',
  categoryId: null,
  collectionIds: [],
  tags: [],
  images: [],
  seoTitle: '',
  seoDescription: '',
  optionNames: [],
  variants: [{
    id: 'var-1',
    title: 'Default',
    sku: 'ZAP-01',
    priceCop: 120000,
    compareAtPriceCop: null,
    quantity: 10,
    options: [],
  }],
  trackInventory: true,
  tax: null,
  createdAt: '2026-10-25T10:00:00.000Z',
  updatedAt: '2026-10-25T10:00:00.000Z',
};

const mockSampleOrder: OrderViewModel = {
  id: 'ord-100',
  orderNumber: 'PED-999',
  customerName: 'Santiago Vélez',
  customerPhone: '+57 300 111 2233',
  shippingAddress: { address: 'Carrera 43A # 1-50', city: 'Medellín', department: 'Antioquia' },
  items: [
    {
      id: 'p-1',
      name: 'Chaqueta de Cuero',
      quantity: 1,
      unitPrice: createMoney(250000, 'COP'),
      subtotal: createMoney(250000, 'COP'),
    },
  ],
  subtotal: createMoney(210084, 'COP'),
  shipping: createMoney(0, 'COP'),
  tax: createMoney(39916, 'COP'),
  total: createMoney(250000, 'COP'),
  orderStatus: 'confirmed',
  paymentStatus: 'paid',
  paymentMethod: 'hosted_redirect',
  createdAt: new Date('2026-10-25T10:00:00Z'),
};

/** CatalogProductForm consulta datos con React Query: necesita su provider. */
const withQueryClient = (ui: React.ReactElement) => (
  <QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>
);

describe('Feature: Orders Expanded Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Mappers', () => {
    it('maps the contract Order as is, without inventing data', () => {
      const vm = mapOrderDtoToViewModel({
        id: 'ord-1',
        orderNumber: 'PED-001',
        contactId: 'con_1',
        contactName: 'Ana Gómez',
        contactPhone: '+573001234567',
        orderStatus: 'preparing',
        paymentStatus: 'pay_on_delivery',
        items: [{ id: 'prod-1', name: 'Vestido', quantity: 2, unitPriceCop: 75000, totalPriceCop: 150000 }],
        subtotalCop: 126050,
        taxAmountCop: 23950,
        shippingCostCop: 12000,
        totalCop: 162000,
        shippingAddress: { addressLine: 'Calle 1 # 2-3', city: 'Bogotá D.C.', department: 'Cundinamarca', notes: null },
        paymentMethodKind: 'cash_on_delivery',
        trackingNumber: null,
        carrier: null,
        createdAt: '2026-10-24T10:00:00Z',
        paidAt: null,
      });
      // El estado "en preparación" ya no se mezcla con "pendiente"
      expect(vm.orderStatus).toBe('preparing');
      expect(vm.paymentStatus).toBe('pay_on_delivery');
      expect(vm.customerName).toBe('Ana Gómez');
      expect(vm.shipping.amount).toBe(12000);
      expect(vm.items[0]?.subtotal.amount).toBe(150000);
      expect(vm.trackingNumber).toBeUndefined();
      expect(vm.paidAt).toBeUndefined();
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
      expect(screen.getByText('Línea de tiempo del pedido')).toBeInTheDocument();
      expect(screen.getByText('Pedido creado')).toBeInTheDocument();
      expect(screen.getByText('Envío')).toBeInTheDocument();
      expect(screen.getByText('Entrega final')).toBeInTheDocument();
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

      const viewBtn = screen.getByRole('button', { name: /ver detalle del pedido ped-999/i });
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

    it('renders the shared product form for adding or editing a product', () => {
      render(withQueryClient(<CatalogProductForm
          onSave={vi.fn()}
          onCancel={vi.fn()}
          product={mockCatalogProduct}
          categories={[]}
          collections={[]}
        />));

      expect(screen.getByDisplayValue('Zapatos')).toBeInTheDocument();
      expect(screen.getByDisplayValue('ZAP-01')).toBeInTheDocument();
    });

    it('asks before discarding typed data and cancels straight away when untouched', async () => {
      const onCancel = vi.fn();
      render(withQueryClient(<CatalogProductForm onSave={vi.fn()} onCancel={onCancel} categories={[]} collections={[]} />));

      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      expect(onCancel).toHaveBeenCalledTimes(1);

      fireEvent.change(
        within(screen.getByRole('region', { name: 'Información del producto' })).getByLabelText(/Nombre/),
        { target: { value: 'Bufanda' } },
      );
      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(await screen.findByText(/cambios sin guardar en el producto/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Seguir editando' }));
      expect(screen.queryByText(/cambios sin guardar en el producto/i)).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
      fireEvent.click(screen.getByRole('button', { name: 'Salir sin guardar' }));
      expect(onCancel).toHaveBeenCalledTimes(2);
    });

    it('validates required fields and saves a valid product', async () => {
      const onSave = vi.fn();
      render(withQueryClient(<CatalogProductForm onSave={onSave} onCancel={vi.fn()} categories={[]} collections={[]} />));

      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
      expect(await screen.findByText(/Escribe al menos 2 caracteres/)).toBeInTheDocument();
      expect(onSave).not.toHaveBeenCalled();

      fireEvent.change(
        within(screen.getByRole('region', { name: 'Información del producto' }))
          .getByLabelText(/Nombre/),
        { target: { value: 'Bufanda' } },
      );
      fireEvent.change(screen.getByLabelText(/SKU/), { target: { value: 'BUF-01' } });
      fireEvent.change(screen.getByLabelText(/^Precio\s*\*?$/), { target: { value: '35000' } });
      fireEvent.change(screen.getByLabelText(/Stock/), { target: { value: '3' } });
      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

      await waitFor(() => expect(onSave).toHaveBeenCalledWith({
        title: 'Bufanda',
        slug: 'bufanda',
        descriptionHtml: '',
        status: 'draft',
        categoryId: null,
        collectionIds: [],
        tags: [],
        images: [],
        seoTitle: '',
        seoDescription: '',
        optionNames: [],
        variants: [{
          title: 'Predeterminada',
          sku: 'BUF-01',
          priceCop: 35000,
          compareAtPriceCop: null,
          quantity: 3,
          options: [],
        }],
        trackInventory: true,
        tax: null,
      }));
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
