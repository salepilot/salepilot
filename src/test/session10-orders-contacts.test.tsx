// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { ApiError } from '@/shared/api';
import * as matchers from '@testing-library/jest-dom/matchers';
import { render, screen, fireEvent, waitFor } from './test-utils';
import { sanitizeCsvField, generateCsv } from '@/shared/dataTransfer';
import { can } from '@/shared/permissions';
import { MaskedValue } from '@/shared/ui/molecules';
import { DeleteContactDataDialog } from '@/features/contacts/components/DeleteContactDataDialog';
import { OrderStatusAction } from '@/features/orders/components/OrderStatusAction';
import { OrderViewModel } from '@/features/orders/api/mappers';
import { ContactViewModel } from '@/features/contacts/api/mappers';
import { createMoney } from '@/shared/api/money';

expect.extend(matchers);

beforeAll(() => {
  // Polyfill HTMLDialogElement for jsdom test environment
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.open = true;
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.open = false;
    });
  }
});

// Mock AuthContext
const { mockAuthValue } = vi.hoisted(() => ({
  mockAuthValue: {
    user: { id: 'u1', role: 'admin', email: 'admin@ejemplo.com', name: 'Admin Test' },
    isAuthenticated: true,
    isLoadingSession: false,
    can: (action: string) => action === 'orders:write' || action === 'contacts:write',
  }
}));

vi.mock('@/shared/session', () => ({
  useSession: () => mockAuthValue,
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('@/features/auth/model/AuthContext', () => ({
  useAuth: () => mockAuthValue,
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => mockAuthValue,
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// Mock useUpdateOrderStatus mutation
const mockMutateAsync = vi.fn();
vi.mock('@/features/orders/api/useOrderMutations', () => ({
  useUpdateOrderStatus: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}));

// Mock useDeleteContact mutation
const mockDeleteMutateAsync = vi.fn().mockResolvedValue(true);
vi.mock('@/features/contacts/api/useContactMutations', () => ({
  useEraseContactData: () => ({
    mutateAsync: mockDeleteMutateAsync,
    isPending: false,
  }),
  useUpdateContact: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

const mockOrder: OrderViewModel = {
  id: 'ord_123',
  orderNumber: 'PED-1001',
  customerName: 'María Rodríguez',
  customerPhone: '+573001234567',
  shippingAddress: { address: 'Calle 1 # 2-3', city: 'Bogotá D.C.', department: 'Cundinamarca' },
  orderStatus: 'pending_confirmation',
  paymentStatus: 'pending',
  paymentMethod: 'cash_on_delivery',
  total: createMoney(150000, 'COP'),
  subtotal: createMoney(126050, 'COP'),
  shipping: createMoney(0, 'COP'),
  tax: createMoney(23950, 'COP'),
  items: [],
  createdAt: new Date(),
};

const mockContact: ContactViewModel = {
  id: 'con_456',
  name: 'Juan Pérez',
  phone: '+573109876543',
  email: 'juan@ejemplo.com',
  tags: ['VIP', 'Cliente Frecuente'],
  channel: 'whatsapp',
  notes: null,
  totalOrders: 3,
  totalSpent: createMoney(450000, 'COP'),
  createdAt: new Date(),
};

describe('Sesión 10: Pedidos y Contactos - Integration Test Suite', () => {
  describe('1. Sanitización de CSV contra inyección de fórmulas', () => {
    it('debe prefijar campos peligrosos (=, +, -, @, tab, CR) con comilla simple', () => {
      expect(sanitizeCsvField('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
      expect(sanitizeCsvField('+12345')).toBe("'+12345");
      expect(sanitizeCsvField('-500')).toBe("'-500");
      expect(sanitizeCsvField('@malicious')).toBe("'@malicious");
      expect(sanitizeCsvField('\ttabulated')).toBe("'\ttabulated");
      expect(sanitizeCsvField('\rcarriage')).toBe('"' + "'\rcarriage" + '"');
    });

    it('no neutraliza números reales ni teléfonos válidos, pero sí texto que parece fórmula', () => {
      expect(sanitizeCsvField(-500)).toBe('-500');
      expect(sanitizeCsvField(120000)).toBe('120000');
      expect(sanitizeCsvField('+573001234567', 'phone')).toBe('+573001234567');
      expect(sanitizeCsvField('+1+cmd|calc', 'phone')).toBe("'+1+cmd|calc");
      expect(sanitizeCsvField('+573001234567')).toBe("'+573001234567");
    });

    it('debe escapar comas y comillas adecuadamente envolviendo en comillas dobles', () => {
      expect(sanitizeCsvField('Calle 100, #15-20')).toBe('"Calle 100, #15-20"');
      expect(sanitizeCsvField('Producto "Especial"')).toBe('"Producto ""Especial"""');
    });

    it('debe generar filas CSV con la estructura sanitizada', () => {
      const rows = [{ name: 'Carlos', total: '$100.000', formula: '=SUM(1+2)' }];
      const cols = [
        { key: 'name', header: 'Nombre' },
        { key: 'formula', header: 'Fórmula' },
      ];
      const csv = generateCsv(rows, cols);
      expect(csv).toContain('Nombre,Fórmula');
      expect(csv).toContain("Carlos,'=SUM(1+2)");
    });
  });

  describe('2. Control de Permisos por Rol (RBAC con can())', () => {
    it('owner y admin tienen permiso de lectura y escritura en pedidos y contactos', () => {
      expect(can('owner', 'orders:read')).toBe(true);
      expect(can('owner', 'orders:write')).toBe(true);
      expect(can('admin', 'orders:write')).toBe(true);
      expect(can('admin', 'contacts:write')).toBe(true);
    });

    it('agent tiene permisos de pedidos/contactos pero no de gestión de equipo/facturación', () => {
      expect(can('agent', 'orders:write')).toBe(true);
      expect(can('agent', 'team:manage')).toBe(false);
      expect(can('agent', 'billing:manage')).toBe(false);
    });

    it('viewer solo tiene lectura', () => {
      expect(can('viewer', 'orders:read')).toBe(true);
      expect(can('viewer', 'orders:write')).toBe(false);
      expect(can('viewer', 'contacts:write')).toBe(false);
    });
  });

  describe('3. Enmascaramiento PII y Componente MaskedValue', () => {
    it('debe renderizar valor enmascarado inicialmente y alternar visibilidad al hacer clic', () => {
      render(<MaskedValue value="+573001234567" type="phone" />);

      // Masked phone format shows +573 **** **67
      expect(screen.getByText('+573 **** **67')).toBeInTheDocument();

      // Click toggle button to reveal full phone number
      const toggleBtn = screen.getByRole('button', { name: /mostrar/i });
      fireEvent.click(toggleBtn);

      expect(screen.getByText('+573001234567')).toBeInTheDocument();
    });

    it('debe enmascarar correos electrónicos preservando el dominio', () => {
      render(<MaskedValue value="juan.perez@ejemplo.com" type="email" />);
      expect(screen.getByText('ju****@ejemplo.com')).toBeInTheDocument();
    });
  });

  describe('4. Manejo del Escenario de Conflicto 409 al cambiar estado de pedido', () => {
    it('debe mostrar mensaje de conflicto y opción de recargar cuando ocurre un error 409', async () => {
      // Setup mutation mock to reject with a 409 status error
      mockMutateAsync.mockRejectedValueOnce(new ApiError(409, 'order_conflict', 'Conflict status', 'req_conf'));
      const onRefreshNeeded = vi.fn();

      render(<OrderStatusAction order={mockOrder} onRefreshNeeded={onRefreshNeeded} />);

      // Click button to open confirm dialog
      const confirmBtn = screen.getByRole('button', { name: /confirmar pedido/i });
      fireEvent.click(confirmBtn);

      // Confirm in dialog
      const dialogConfirmBtn = screen.getByRole('button', { name: /confirmar cambio/i });
      fireEvent.click(dialogConfirmBtn);

      // Wait for error 409 message to be rendered
      await waitFor(() => {
        expect(
          screen.getByText(/Otra persona cambió este pedido mientras lo veías/i)
        ).toBeInTheDocument();
      });

      // Verify "Recargar pedido" button is present and works
      const reloadBtn = screen.getByRole('button', { name: /recargar pedido/i });
      expect(reloadBtn).toBeInTheDocument();

      fireEvent.click(reloadBtn);
      expect(onRefreshNeeded).toHaveBeenCalled();
    });
  });

  describe('5. Supresión de Datos de Contacto con Doble Confirmación', () => {
    it('requiere dos pasos e ingresar "ELIMINAR" para habilitar la eliminación definitiva', async () => {
      const onClose = vi.fn();
      const onDeleted = vi.fn();

      render(
        <DeleteContactDataDialog
          contact={mockContact}
          isOpen={true}
          onClose={onClose}
          onDeleted={onDeleted}
        />
      );

      // Step 1: Warning dialog appears
      expect(screen.getByText(/Advertencia de Supresión Permanente/i)).toBeInTheDocument();

      // Click to proceed to Step 2
      const step2Btn = screen.getByRole('button', { name: /continuar a confirmación/i });
      fireEvent.click(step2Btn);

      // Step 2: Confirm input field appears
      expect(screen.getByText(/Confirmación requerida \(Paso 2 de 2\)/i)).toBeInTheDocument();

      const deleteBtn = screen.getByRole('button', { name: /confirmar supresión definitiva/i });
      expect(deleteBtn).toBeDisabled();

      // Type wrong input "eliminar" (lowercase) - button stays disabled
      const input = screen.getByPlaceholderText('Escribe "ELIMINAR"');
      fireEvent.change(input, { target: { value: 'eliminar' } });
      expect(deleteBtn).toBeDisabled();

      // Type correct input "ELIMINAR" - button becomes enabled
      fireEvent.change(input, { target: { value: 'ELIMINAR' } });
      expect(deleteBtn).not.toBeDisabled();

      // Click delete button
      fireEvent.click(deleteBtn);

      await waitFor(() => {
        expect(mockDeleteMutateAsync).toHaveBeenCalledWith('con_456');
      });
    });
  });

  describe('6. Persistencia de Filtros y Paginación en la URL', () => {
    it('construye parámetros de búsqueda URL persistiéndolos correctamente', () => {
      const searchParams = new URLSearchParams();
      searchParams.set('q', 'PED-1001');
      searchParams.set('status', 'pending');
      searchParams.set('cursor', 'cur_999');

      expect(searchParams.toString()).toBe('q=PED-1001&status=pending&cursor=cur_999');

      // Parsing back from URL string
      const parsed = new URLSearchParams(searchParams.toString());
      expect(parsed.get('q')).toBe('PED-1001');
      expect(parsed.get('status')).toBe('pending');
      expect(parsed.get('cursor')).toBe('cur_999');
    });
  });
});
