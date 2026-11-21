import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { SessionProvider } from '@/features/auth';
import { AppRoutes } from '@/app/App';
import { ThemeProvider } from '@/shared/theme';
import { server } from '@/mocks/server';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { setScenarios } from '@/mocks/scenarios';
import { getAccessToken } from '@/shared/api';

/** Sustituto mínimo de user-event (no está instalado en el repo): escribe con change y pulsa con click. */
const makeUser = () => ({
  type: async (element: HTMLElement, text: string) => {
    await act(async () => {
      fireEvent.change(element, { target: { value: text } });
    });
  },
  clear: async (element: HTMLElement) => {
    await act(async () => {
      fireEvent.change(element, { target: { value: '' } });
    });
  },
  click: async (element: HTMLElement) => {
    await act(async () => {
      fireEvent.click(element);
    });
  },
});

const renderAt = (path: string) =>
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </ThemeProvider>,
  );

const signIn = async (user: ReturnType<typeof makeUser>, email: string, code = MOCK_TOTP_CODE) => {
  await user.type(await screen.findByLabelText(/^Correo/), email);
  await user.type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
  await user.click(screen.getByRole('button', { name: 'Continuar' }));
  await user.type(await screen.findByLabelText(/Código de verificación/), code);
  await user.click(screen.getByRole('button', { name: 'Verificar y entrar' }));
};

describe('acceso y shell del Control Plane', () => {
  it('sin sesión redirige a acceso conservando la ruta pedida', async () => {
    renderAt('/negocios');
    expect(await screen.findByRole('heading', { level: 1, name: 'Acceso al Control Plane' })).toBeInTheDocument();
  });

  it('entra con contraseña y código, vuelve a la ruta pedida y mantiene el token solo en memoria', async () => {
    const user = makeUser();
    renderAt('/acceso?volver=%2Fnegocios');
    await signIn(user, 'ops@salepilot.test');
    expect(await screen.findByRole('heading', { level: 1, name: 'Negocios' })).toBeInTheDocument();
    expect(getAccessToken()).not.toBeNull();
    expect(JSON.stringify({ ...localStorage })).not.toContain('mock.');
    expect(Object.keys(sessionStorage)).toHaveLength(0);
  });

  it('muestra «Sin permiso» al entrar por URL directa a una sección que el rol no incluye', async () => {
    const user = makeUser();
    renderAt('/acceso?volver=%2Fnegocios');
    await signIn(user, 'design@salepilot.test');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Negocios' })).not.toBeInTheDocument();
  });

  it('fuera de desarrollo una sección de fase futura no existe: ni en el menú ni por URL directa (404)', async () => {
    const user = makeUser();
    renderAt('/acceso?volver=%2Fcuentas');
    await signIn(user, 'super@salepilot.test');
    expect(await screen.findByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeInTheDocument();
    for (const name of ['Cuentas', 'Usuarios', 'Auditoría', 'Flags', 'Pruebas']) {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByText('Solo desarrollo')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Negocios' }).length).toBeGreaterThan(0);
  });

  it('el menú muestra solo lo permitido por el rol', async () => {
    const user = makeUser();
    renderAt('/acceso');
    await signIn(user, 'design@salepilot.test');
    await screen.findByRole('heading', { level: 1, name: 'Inicio' });
    // Design Admin es de una fase futura: fuera de desarrollo no se ofrece, y Negocios no lo permite su rol.
    expect(screen.queryByRole('link', { name: 'Design Admin' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Negocios' })).not.toBeInTheDocument();
  });

  it('un código erróneo cuenta intentos y vuelve al paso 1 al agotarlos, conservando el correo', async () => {
    const user = makeUser();
    renderAt('/acceso');
    await user.type(await screen.findByLabelText(/^Correo/), 'ops@salepilot.test');
    await user.type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const field = await screen.findByLabelText(/Código de verificación/);
      await user.clear(field);
      await user.type(field, '000000');
      await user.click(screen.getByRole('button', { name: 'Verificar y entrar' }));
      if (attempt < 4) await screen.findByText(/Te quedan/);
    }
    expect(await screen.findByText(/Agotaste los intentos/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Correo/)).toHaveValue('ops@salepilot.test');
  });

  it('el error del paso 1 no revela si el correo existe', async () => {
    const user = makeUser();
    renderAt('/acceso');
    await user.type(await screen.findByLabelText(/^Correo/), 'nadie@salepilot.test');
    await user.type(screen.getByLabelText(/^Contraseña/), 'otra-clave');
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa el correo y la contraseña');
  });

  it('un 429 bloquea el envío con cuenta atrás', async () => {
    setScenarios('rate-limit');
    const user = makeUser();
    renderAt('/acceso');
    await user.type(await screen.findByLabelText(/^Correo/), 'ops@salepilot.test');
    await user.type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/Intenta de nuevo en \d+ s/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continuar/ })).toBeDisabled();
  });

  it('restaura la sesión al cargar con un solo POST a /cp/auth/refresh', async () => {
    const user = makeUser();
    const first = renderAt('/acceso');
    await signIn(user, 'ops@salepilot.test');
    await screen.findByRole('heading', { level: 1, name: 'Inicio' });
    first.unmount();

    const refresh = vi.fn();
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/cp/auth/refresh')) refresh();
    });
    renderAt('/negocios');
    expect(await screen.findByRole('heading', { level: 1, name: 'Negocios' })).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('con la sesión revocada vuelve a acceso sin bucles', async () => {
    const user = makeUser();
    const first = renderAt('/acceso');
    await signIn(user, 'ops@salepilot.test');
    await screen.findByRole('heading', { level: 1, name: 'Inicio' });
    first.unmount();

    setScenarios('revoked');
    renderAt('/panel');
    expect(await screen.findByRole('heading', { level: 1, name: 'Acceso al Control Plane' })).toBeInTheDocument();
  });

  it('un fallo de red al restaurar muestra error con reintento y no expulsa', async () => {
    setScenarios('offline');
    renderAt('/panel');
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Acceso al Control Plane' })).not.toBeInTheDocument();
  });

  it('cerrar sesión revoca, limpia el token y muestra la confirmación', async () => {
    const user = makeUser();
    renderAt('/acceso');
    await signIn(user, 'ops@salepilot.test');
    await screen.findByRole('heading', { level: 1, name: 'Inicio' });
    await user.click(screen.getByRole('button', { name: 'Menú de la cuenta' }));
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByText('Cerraste sesión correctamente.')).toBeInTheDocument();
    await waitFor(() => expect(getAccessToken()).toBeNull());
  });

  it('el mock de logout sin token devuelve 401 (el servidor decide)', async () => {
    const response = await fetch('http://localhost:3000/api/v1/cp/auth/logout', { method: 'POST' });
    expect(response.status).toBe(401);
    server.use(http.get('*/ping', () => HttpResponse.json({})));
  });
});
