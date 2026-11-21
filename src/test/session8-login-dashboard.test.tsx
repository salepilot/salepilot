/* eslint-disable @typescript-eslint/ban-ts-comment, @typescript-eslint/no-explicit-any */
// @ts-nocheck
// @vitest-environment jsdom
import { panelPath } from '@/shared/navigation';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { Login } from '../features/auth/pages/Login';
import { DashboardRoute as Dashboard } from '../app/pages/DashboardRoute';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../features/auth/model/AuthContext';
import { RealtimeProvider } from '@/shared/realtime';

expect.extend(matchers);

const mockResponses: Record<string, any> = {
  '/metrics/summary': {
    kpis: {
      totalConversations: { current: 100, previous: 90, changePercentage: 10 },
      closedSales: { current: 35, previous: 28, changePercentage: 25 },
      totalRevenueCop: { current: 5000000, previous: 4000000, changePercentage: 25 },
      avgResponseTimeSeconds: { current: 30, previous: 35, changePercentage: -14 },
    },
    dailySeries: [],
  },
  '/billing/entitlements': {
    usage: { messages_month: 250 },
    limits: { messages_month: 1000 },
  },
  '/conversations': {
    items: [],
    nextCursor: null,
  },
  '/auth/login': {
    accessToken: 'mock_token',
    user: { id: '1', email: 'test@ejemplo.com', fullName: 'Test User', role: 'admin', tenantId: 't1', companyName: 'Test Co' },
  },
};

const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { retry: false, gcTime: 0 },
    mutations: { retry: false },
  },
});

const TestWrapper = ({ children, initialEntries = ['/'] }: { children?: React.ReactNode, initialEntries?: string[] }) => {
  const [queryClient] = React.useState(() => createTestQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={initialEntries}>
            {children}
          </MemoryRouter>
        </AuthProvider>
      </RealtimeProvider>
    </QueryClientProvider>
  );
};

import { apiClient } from '@/shared/api';

describe('Sesión 8: Login y Dashboard', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'GET').mockImplementation(async (path: any) => {
      const endpoint = Object.keys(mockResponses).find((k) => path.includes(k));
      if (endpoint) {
        return {
          data: mockResponses[endpoint],
          error: undefined,
          response: new Response(),
        } as any;
      }
      return { data: undefined, error: new Error('Not found'), response: new Response() } as any;
    });

    vi.spyOn(apiClient, 'POST').mockImplementation(async (path: any) => {
      const endpoint = Object.keys(mockResponses).find((k) => path.includes(k));
      if (endpoint) {
        return {
          data: mockResponses[endpoint],
          error: undefined,
          response: new Response(),
        } as any;
      }
      return { data: undefined, error: new Error('Not found'), response: new Response() } as any;
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('Login', () => {
    it('debe mostrar errores de validación con campos vacíos', async () => {
      render(
        <TestWrapper>
          <Login />
        </TestWrapper>
      );

      fireEvent.click(await screen.findByRole('button', { name: /^continuar$/i }));
      expect(await screen.findByText(/correo electrónico inválido/i)).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'test@ejemplo.com' } });
      fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
      fireEvent.click(await screen.findByRole('button', { name: /iniciar sesión/i }));
      expect(await screen.findByText(/la contraseña es requerida/i)).toBeInTheDocument();
    });

    it('debe rechazar redirección a URL externa y volver al inicio', async () => {
      render(
        <TestWrapper initialEntries={[{ pathname: '/login', state: { from: { pathname: 'https://malicious.com' } } }]}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path={panelPath.dashboard()} element={<h1>Inicio del panel</h1>} />
          </Routes>
        </TestWrapper>
      );

      fireEvent.change(await screen.findByLabelText(/correo electrónico/i), { target: { value: 'test@ejemplo.com' } });
      fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
      fireEvent.change(await screen.findByLabelText(/^contraseña/i), { target: { value: 'ClaveSegura123!' } });
      fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

      // Una ruta externa no es válida: se vuelve a la raíz del propio panel
      expect(await screen.findByRole('heading', { name: 'Inicio del panel' })).toBeInTheDocument();
    });
  });

  describe('Dashboard', () => {
    it('debe cargar los KPIs que define el contrato de métricas', async () => {
      render(
        <TestWrapper initialEntries={['/?range=7d']}>
          <Dashboard />
        </TestWrapper>
      );

      expect(await screen.findByRole('heading', { level: 3, name: /^conversaciones$/i })).toBeInTheDocument();
      expect(await screen.findByText(/ventas cerradas/i)).toBeInTheDocument();
      expect(await screen.findByText(/ventas \(cop\)/i)).toBeInTheDocument();
      expect(await screen.findByText(/tiempo de respuesta/i)).toBeInTheDocument();
    });

    it('debe mostrar la lista de atención', async () => {
      render(
        <TestWrapper>
          <Dashboard />
        </TestWrapper>
      );

      expect(await screen.findByText(/requiere atención/i)).toBeInTheDocument();
    });

    it('debe sincronizar el rango con la URL', async () => {
      render(
        <TestWrapper initialEntries={['/?range=90d']}>
          <Dashboard />
        </TestWrapper>
      );

      // El periodo vive en la dirección: el selector refleja la URL y la actualiza al cambiar.
      const selector = await screen.findByRole('combobox', { name: /periodo de las métricas/i });
      expect(selector).toHaveValue('90d');

      fireEvent.change(selector, { target: { value: '30d' } });
      await waitFor(() => expect(selector).toHaveValue('30d'));
    });
  });
});

