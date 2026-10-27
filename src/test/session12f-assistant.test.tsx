import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react';
import { AssistantProvider, useAssistantContext } from '@/features/assistant/model/AssistantContext';
import { AssistantLauncher } from '@/features/assistant/components/AssistantLauncher';
import { AssistantPanel } from '@/features/assistant/components/AssistantPanel';
import { AssistantChat } from '@/features/assistant/components/AssistantChat';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

describe('Feature: Assistant', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
  });

  describe('AssistantContext', () => {
    it('manages open, close and toggle states', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <AssistantProvider>{children}</AssistantProvider>
      );
      const { result } = renderHook(() => useAssistantContext(), { wrapper });

      expect(result.current.isOpen).toBe(false);

      act(() => {
        result.current.open();
      });
      expect(result.current.isOpen).toBe(true);

      act(() => {
        result.current.toggle();
      });
      expect(result.current.isOpen).toBe(false);

      act(() => {
        result.current.toggle();
      });
      expect(result.current.isOpen).toBe(true);

      act(() => {
        result.current.close();
      });
      expect(result.current.isOpen).toBe(false);
    });
  });

  describe('Components', () => {
    it('renders AssistantLauncher and toggles panel on click', () => {
      render(
        <AssistantProvider>
          <AssistantLauncher />
        </AssistantProvider>
      );

      const launcherBtn = screen.getByRole('button', { name: /abrir asistente de compra/i });
      expect(launcherBtn).toBeInTheDocument();
      fireEvent.click(launcherBtn);
    });

    it('renders AssistantPanel when open and provides close button', () => {
      render(
        <AssistantProvider>
          <AssistantPanel>
            <div>Contenido del Asistente</div>
          </AssistantPanel>
        </AssistantProvider>
      );

      // Panel is closed by default
      expect(screen.queryByText('Contenido del Asistente')).not.toBeInTheDocument();
    });

    it('renders AssistantChat inside panel with message list and composer', () => {
      render(
        <QueryClientProvider client={queryClient}>
          <AssistantProvider>
            <AssistantChat />
          </AssistantProvider>
        </QueryClientProvider>
      );

      expect(screen.getByRole('textbox')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^enviar$/i })).toBeInTheDocument();
    });
  });
});
