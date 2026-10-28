// @vitest-environment jsdom
import { StrictMode } from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { setMockAuthUser, MOCK_SIGNUP_TENANT_ID } from '@/mocks/authHandlers';
import { WelcomePage } from '@/features/onboarding/pages/WelcomePage';

const wrap = () => (
  <StrictMode>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/bienvenida']}>
        <Routes>
          <Route path="/bienvenida" element={<WelcomePage />} />
          <Route path="/onboarding" element={<h1>Guía de activación</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  </StrictMode>
);

/** Espera a que se consulte el estado del onboarding: el formulario aparece cuando todavía no está completo. */
const renderPage = async () => {
  render(wrap());
  await screen.findByRole('heading', { level: 1, name: /bienvenido a salepilot/i });
};

describe('Bienvenida', { timeout: 30_000 }, () => {
  beforeEach(() => {
    setMockAuthUser({ id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: MOCK_SIGNUP_TENANT_ID, companyName: 'Dulces Laura' });
  });
  afterEach(() => cleanup());

  it('shows three optional questions with the heading focused and a fixed region', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { level: 1, name: /bienvenido a salepilot/i })).toHaveFocus();
    expect(screen.getByLabelText(/qué vendes/i)).toHaveValue('');
    expect(screen.getByLabelText(/ya vendes por whatsapp/i)).toHaveValue('');
    expect(screen.getByText(/colombia \(cop\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/sin tarjeta/i)).toBeNull();
  });

  it('saves only what was answered and goes to the activation guide', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.put('/api/v1/onboarding/profile', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return new HttpResponse(null, { status: 204 }); }));
    await renderPage();
    fireEvent.change(screen.getByLabelText(/qué vendes/i), { target: { value: '  ropa  ' } });
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    expect(await screen.findByRole('heading', { name: 'Guía de activación' })).toBeInTheDocument();
    expect(body).toEqual({ sells: 'ropa' });
  });

  it('sends the already-selling answer as a boolean', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.put('/api/v1/onboarding/profile', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return new HttpResponse(null, { status: 204 }); }));
    await renderPage();
    fireEvent.change(screen.getByLabelText(/ya vendes por whatsapp/i), { target: { value: 'no' } });
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    await screen.findByRole('heading', { name: 'Guía de activación' });
    expect(body).toEqual({ alreadySelling: false });
  });

  it('does not call the server when nothing was answered', async () => {
    let calls = 0;
    server.use(http.put('/api/v1/onboarding/profile', () => { calls += 1; return new HttpResponse(null, { status: 204 }); }));
    await renderPage();
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    expect(await screen.findByRole('heading', { name: 'Guía de activación' })).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('skips the step without saving', async () => {
    let calls = 0;
    server.use(http.put('/api/v1/onboarding/profile', () => { calls += 1; return new HttpResponse(null, { status: 204 }); }));
    await renderPage();
    fireEvent.change(screen.getByLabelText(/qué vendes/i), { target: { value: 'ropa' } });
    fireEvent.click(screen.getByRole('button', { name: /omitir por ahora/i }));
    expect(await screen.findByRole('heading', { name: 'Guía de activación' })).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('rejects «qué vendes» longer than 120 characters in Spanish', async () => {
    let calls = 0;
    server.use(http.put('/api/v1/onboarding/profile', () => { calls += 1; return new HttpResponse(null, { status: 204 }); }));
    await renderPage();
    fireEvent.change(screen.getByLabelText(/qué vendes/i), { target: { value: 'a'.repeat(121) } });
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    expect(await screen.findByText(/escribe máximo 120 caracteres/i)).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('keeps the person on the page with the request id when saving fails, and lets them skip', async () => {
    server.use(http.put('/api/v1/onboarding/profile', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'req_ob_500' }, { status: 500 })));
    await renderPage();
    fireEvent.change(screen.getByLabelText(/qué vendes/i), { target: { value: 'ropa' } });
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/no pudimos guardar tus respuestas/i);
    expect(alert).toHaveTextContent(/req_ob_500/);
    expect(screen.getByRole('heading', { level: 1, name: /bienvenido a salepilot/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /omitir por ahora/i }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Guía de activación' })).toBeInTheDocument());
  });
});

describe('Bienvenida cuando el onboarding ya terminó', { timeout: 30_000 }, () => {
  beforeEach(() => {
    setMockAuthUser({ id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín' });
  });
  afterEach(() => cleanup());

  const wrapWithPanel = () => (
    <StrictMode>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <MemoryRouter initialEntries={['/bienvenida']}>
          <Routes>
            <Route path="/bienvenida" element={<WelcomePage />} />
            <Route path="/dashboard" element={<h1>Panel principal</h1>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>
  );

  it('sends the person to the dashboard without showing the questions', async () => {
    render(wrapWithPanel());
    expect(await screen.findByRole('heading', { name: 'Panel principal' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/qué vendes/i)).toBeNull();
  });

  it('shows a loading state first instead of flashing the form', () => {
    render(wrapWithPanel());
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/qué vendes/i)).toBeNull();
  });

  it('still shows the form when the status cannot be read, so nobody is locked out', async () => {
    server.use(http.get('/api/v1/auth/me', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'req_me' }, { status: 500 })));
    render(wrapWithPanel());
    expect(await screen.findByRole('heading', { level: 1, name: /bienvenido a salepilot/i })).toBeInTheDocument();
  });
});
