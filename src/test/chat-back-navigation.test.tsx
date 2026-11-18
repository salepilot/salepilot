import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { ToastProvider } from '@/shared/ui';
import { NavigationHistoryProvider } from '@/shared/navigation';
import { ConversationDetail } from '@/features/conversations/pages/ConversationDetail';
import { resolveBackOrigin } from '@/features/conversations/api/conversations.constants';

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'ten_1' },
    checkPermission: () => ({ allowed: true }),
  }),
  useFeature: () => ({ allowed: true }),
}));

vi.mock('@/shared/realtime/hooks', () => ({ useRealtimeSync: () => undefined }));

const CHAT = 'conv_1002';

const renderApp = (initialEntries: string[]) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={initialEntries}>
          <NavigationHistoryProvider>
            <Routes>
              <Route path="/orders/:id" element={<h1>Pantalla del pedido <Link to={`/conversations/${CHAT}`}>Ver conversación</Link></h1>} />
              <Route path="/contacts/:id" element={<h1>Pantalla del contacto <Link to={`/conversations/${CHAT}`}>Abrir chat</Link></h1>} />
              <Route path="/conversations" element={<h1>Lista de conversaciones</h1>} />
              <Route path="/conversations/:id" element={<ConversationDetail />} />
            </Routes>
          </NavigationHistoryProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );

describe('Chat: «Volver» regresa al origen real', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
  });

  it('desde un pedido, vuelve al pedido y no a la lista de conversaciones', async () => {
    renderApp(['/orders/ord_2001']);
    fireEvent.click(screen.getByRole('link', { name: 'Ver conversación' }));

    const back = await screen.findByRole('button', { name: 'Volver al pedido' });
    expect(screen.queryByRole('link', { name: /volver a la lista de conversaciones/i })).not.toBeInTheDocument();

    fireEvent.click(back);
    expect(await screen.findByRole('heading', { level: 1, name: /pantalla del pedido/i })).toBeInTheDocument();
  });

  it('desde un contacto, vuelve al contacto', async () => {
    renderApp(['/contacts/con_5002']);
    fireEvent.click(screen.getByRole('link', { name: 'Abrir chat' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Volver al contacto' }));
    expect(await screen.findByRole('heading', { level: 1, name: /pantalla del contacto/i })).toBeInTheDocument();
  });

  it('con enlace directo o desde la bandeja, sigue yendo a la lista con sus filtros', async () => {
    renderApp([`/conversations/${CHAT}?status=agent_active`]);
    const back = await screen.findByRole('link', { name: 'Volver a la lista de conversaciones' });
    expect(back).toHaveAttribute('href', '/conversations?status=agent_active');
  });
});

describe('resolveBackOrigin', () => {
  it('reconoce de dónde se llegó al chat', () => {
    expect(resolveBackOrigin(undefined)).toBe('conversations');
    expect(resolveBackOrigin('/conversations')).toBe('conversations');
    expect(resolveBackOrigin('/conversations/conv_1001')).toBe('conversations');
    expect(resolveBackOrigin('/orders/ord_2001')).toBe('order');
    expect(resolveBackOrigin('/orders')).toBe('orders');
    expect(resolveBackOrigin('/contacts/con_5001')).toBe('contact');
    expect(resolveBackOrigin('/contacts')).toBe('contacts');
    expect(resolveBackOrigin('/')).toBe('other');
  });
});
