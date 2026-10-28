 
// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from './test-utils';
import { Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { GuestOnly, RequireAuth } from '@/app/router';
import { Login } from '@/features/auth/pages/Login';

describe('mock login navigation', () => {
  it('keeps the session when returning to the originally requested protected route', async () => {
    server.use(
      http.post('/api/v1/auth/refresh', () =>
        HttpResponse.json({ code: 'unauthorized' }, { status: 401 })
      )
    );
    window.history.replaceState({}, '', '/protected');

    render(
      <Routes>
        <Route
          path="/login"
          element={
            <GuestOnly>
              <Login />
            </GuestOnly>
          }
        />
        <Route
          path="/protected"
          element={
            <RequireAuth>
              <h1>Protected panel</h1>
            </RequireAuth>
          }
        />
      </Routes>
    );

    await screen.findByRole('button', { name: 'Continuar' });
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), {
      target: { value: 'random@example.co' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.change(await screen.findByLabelText(/^contraseña/i), {
      target: { value: 'random-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByRole('heading', { name: 'Protected panel' })).toBeInTheDocument();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/protected');
    });
  });
});
