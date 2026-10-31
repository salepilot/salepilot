// @vitest-environment jsdom
import { StrictMode, useState } from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MOCK_SIGNUP_CODE } from '@/mocks/authHandlers';
import { RealtimeProvider } from '@/shared/realtime';
import { ToastProvider } from '@/shared/ui';
import { GuestOnly, RequireAuth } from '@/app/router';
import { AuthProvider } from '@/features/auth/model/AuthContext';
import { Register } from '@/features/auth/pages/Register';
import { WelcomePage } from '@/features/onboarding/pages/WelcomePage';

/** Rutas reales de guarda: /signup es solo para invitados y /bienvenida exige sesión. */
const Harness = () => {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }));
  return (
    <StrictMode>
      <QueryClientProvider client={client}>
        <RealtimeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={['/signup']}>
                <Routes>
                  <Route path="/signup" element={<GuestOnly><Register /></GuestOnly>} />
                  <Route path="/bienvenida" element={<RequireAuth><WelcomePage /></RequireAuth>} />
                  <Route path="/" element={<h1>Panel</h1>} />
                  <Route path="/login" element={<h1>Ingreso</h1>} />
                </Routes>
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </RealtimeProvider>
      </QueryClientProvider>
    </StrictMode>
  );
};

describe('Registro → bienvenida (mock con sesión real)', { timeout: 30_000 }, () => {
  afterEach(() => cleanup());

  it('shows the welcome questions right after finishing the signup, without bouncing to the panel', async () => {
    render(<Harness />);
    fireEvent.change(await screen.findByLabelText(/correo electrónico/i), { target: { value: 'nuevo@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByRole('heading', { level: 1, name: /código de verificación/i });
    fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => MOCK_SIGNUP_CODE } });

    fireEvent.change(await screen.findByLabelText(/nombre completo/i), { target: { value: 'Laura Gómez' } });
    fireEvent.change(screen.getByLabelText(/nombre del negocio/i), { target: { value: 'Dulces Laura' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));

    expect(await screen.findByRole('heading', { level: 1, name: /bienvenido a salepilot/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Panel' })).toBeNull();
    await waitFor(() => expect(screen.getByLabelText(/qué vendes/i)).toBeInTheDocument());
  });
});
