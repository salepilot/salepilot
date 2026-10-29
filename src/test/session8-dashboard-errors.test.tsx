/* eslint-disable @typescript-eslint/ban-ts-comment, i18next/no-literal-string, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars, @typescript-eslint/consistent-type-assertions */
// @ts-nocheck
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as matchers from '@testing-library/jest-dom/matchers';
import { render, screen, cleanup } from '@testing-library/react';
import { Dashboard } from '../features/dashboard/pages/Dashboard';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { apiClient } from '@/shared/api';

expect.extend(matchers);

const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { retry: false, gcTime: 0 },
    mutations: { retry: false },
  },
});

const TestWrapper = ({ children }: { children?: React.ReactNode }) => {
  const [queryClient] = React.useState(() => createTestQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        {children}
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('Dashboard Error Isolation', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('debe mostrar ErrorState en la lista de atención si falla, manteniendo los KPIs', async () => {
    vi.spyOn(apiClient, 'GET').mockImplementation(async (path: string) => {
      if (path.includes('/metrics/summary')) {
        return {
          data: {
            kpis: {
              totalConversations: { current: 100, previous: 90, variation: 10, formattedValue: '100' },
              avgResponseTimeSeconds: { current: 30, previous: 35, variation: -14, formattedValue: '30s' },
              botResolutionRate: { current: 70, previous: 65, variation: 7, formattedValue: '70%' },
              handoverRate: { current: 20, previous: 25, variation: -20, formattedValue: '20%' },
              orderConversion: { current: 15, previous: 12, variation: 25, formattedValue: '15%' },
              totalRevenueCop: { current: 5000000, previous: 4000000, variation: 25, formattedValue: '$5.0M' },
              avgTicketCop: { current: 150000, previous: 140000, variation: 7, formattedValue: '$150k' },
            },
            dailySeries: [],
          },
          error: undefined,
          response: new Response(),
        } as any;
      }
      
      if (path.includes('/conversations')) {
        return { data: undefined, error: new Error('Simulated failure'), response: new Response() } as any;
      }

      if (path.includes('/billing/entitlements')) {
        return { data: { usage: { messages_month: 10 }, limits: { messages_month: 100 } }, error: undefined } as any;
      }

      return { data: {}, error: undefined } as any;
    });

    render(
      <TestWrapper>
        <Dashboard />
      </TestWrapper>
    );

    // Check KPIs are visible
    expect(await screen.findByText(/conversaciones totales/i)).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();

    // Check attention list shows error
    expect(await screen.findByText(/error al cargar pendientes/i)).toBeInTheDocument();
  });
});
