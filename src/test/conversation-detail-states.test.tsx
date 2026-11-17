import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { db } from '@/mocks/db';
import { server } from '@/mocks/server';
import { ToastProvider } from '@/shared/ui';
import { NavigationHistoryProvider } from '@/shared/navigation';
import { ConversationDetail } from '@/features/conversations/pages/ConversationDetail';

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'ten_1' },
    checkPermission: () => ({ allowed: true }),
  }),
  useFeature: () => ({ allowed: true }),
}));

vi.mock('@/shared/realtime/hooks', () => ({ useRealtimeSync: () => undefined }));

const renderDetail = (id: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={[`/conversations/${id}`]}>
          <NavigationHistoryProvider>
            <Routes>
              <Route path="/conversations/:id" element={<ConversationDetail />} />
            </Routes>
          </NavigationHistoryProvider>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );

const failWith = (status: number) => HttpResponse.json({ code: 'forced', message: 'forzado', requestId: `req_${status}` }, { status });

const idOfStatus = (status: 'waiting_agent' | 'agent_active'): string => {
  const found = db.conversations.find((item) => item.status === status);
  if (!found) throw new Error(`Sin conversación en estado ${status}`);
  return found.id;
};

describe('ConversationDetail: estados de error y acciones fallidas', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
  });

  it('una conversación inexistente muestra «no encontrada» sin botón de reintento', async () => {
    renderDetail('conv_inexistente');
    expect(await screen.findByRole('heading', { level: 1, name: 'No encontramos esta conversación' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reintentar/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a la lista de conversaciones' })).toHaveAttribute('href', '/conversations');
  });

  it('sin permiso (403) lo dice y no ofrece reintentar', async () => {
    server.use(http.get('/api/v1/conversations/:id', () => failWith(403)));
    renderDetail(idOfStatus('agent_active'));
    expect(await screen.findByRole('heading', { level: 1, name: 'No tienes acceso a esta conversación' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reintentar/i })).not.toBeInTheDocument();
  });

  it('un error del servidor ofrece reintentar y recupera la conversación', async () => {
    let calls = 0;
    server.use(
      http.get('/api/v1/conversations/:id', ({ params }) => {
        calls += 1;
        if (calls === 1) return failWith(500);
        const found = db.conversations.find((item) => item.id === params.id);
        return found ? HttpResponse.json(found) : failWith(404);
      }),
    );
    renderDetail(idOfStatus('agent_active'));

    expect(await screen.findByRole('heading', { level: 1, name: 'No pudimos abrir esta conversación' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));

    expect(await screen.findByRole('button', { name: 'Devolver al bot' })).toBeInTheDocument();
    expect(calls).toBeGreaterThan(1);
  });

  it('si otra persona ya tomó la conversación (409) lo avisa tal cual', async () => {
    server.use(http.post('/api/v1/conversations/:id/take', () => failWith(409)));
    renderDetail(idOfStatus('waiting_agent'));

    fireEvent.click(await screen.findByRole('button', { name: 'Tomar conversación' }));
    expect(await screen.findByText(/Otra persona ya tomó esta conversación\./)).toBeInTheDocument();
  });

  it('un fallo al tomar distinto de 409 muestra el error genérico', async () => {
    server.use(http.post('/api/v1/conversations/:id/take', () => failWith(500)));
    renderDetail(idOfStatus('waiting_agent'));

    fireEvent.click(await screen.findByRole('button', { name: 'Tomar conversación' }));
    expect(await screen.findByText(/No se pudo completar la acción/)).toBeInTheDocument();
  });

  it('un fallo al devolver al bot muestra el error', async () => {
    server.use(http.post('/api/v1/conversations/:id/release', () => failWith(500)));
    renderDetail(idOfStatus('agent_active'));

    fireEvent.click(await screen.findByRole('button', { name: 'Devolver al bot' }));
    expect(await screen.findByText(/No se pudo completar la acción/)).toBeInTheDocument();
  });

  it('cancelar el cierre no cierra y un fallo al cerrar muestra el error', async () => {
    server.use(http.post('/api/v1/conversations/:id/close', () => failWith(500)));
    renderDetail(idOfStatus('agent_active'));

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar conversación' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByText('¿Estás seguro de que deseas cerrar esta conversación?')).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar conversación' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cerrar conversación' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    expect(await screen.findByText(/No se pudo completar la acción/)).toBeInTheDocument();
  });
});
