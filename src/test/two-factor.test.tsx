// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { MOCK_REAUTH_TOKEN, setMockAuthUser, setMockMfaEnabled } from '@/mocks/authHandlers';
import { MOCK_RECOVERY_CODES, MOCK_TOTP_CODE } from '@/mocks/mfaState';
import { apiClient } from '@/shared/api';
import { ToastProvider } from '@/shared/ui';
import { panelPath } from '@/shared/navigation';
import { Login } from '@/features/auth/pages/Login';
import { AccessReturn } from '@/features/auth/pages/AccessReturn';
import { AccessMethods } from '@/features/auth/pages/AccessMethods';
import { TwoFactorSetup } from '@/features/auth/pages/TwoFactorSetup';

const USER = { id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner' as const, tenantId: 'tenant_1', companyName: 'Modas Medellín' };
const PASSWORD = 'ClaveActual123';

const { startSession, login } = vi.hoisted(() => ({ startSession: vi.fn(), login: vi.fn() }));

vi.mock('@/features/auth/model/AuthContext', () => ({ useAuth: () => ({ user: USER, startSession, login }) }));
vi.mock('@/features/auth/model/mfa', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth/model/mfa')>()),
  isTwoFactorAuthEnabled: () => true,
}));

const renderAt = (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <Login /> },
      { path: '/acceso/retorno', element: <AccessReturn /> },
      { path: panelPath.accessMethods(), element: <AccessMethods /> },
      { path: panelPath.accessTwoFactor(), element: <TwoFactorSetup /> },
      { path: '*', element: <h1>Inicio del panel</h1> },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return router;
};

const pasteCode = (code: string) => {
  fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => code } });
};
const click = async (name: RegExp) => fireEvent.click(await screen.findByRole('button', { name }));

/** El servidor simulado deja el reto pendiente y el formulario de acceso llega al segundo paso. */
const reachSecondStep = async () => {
  setMockMfaEnabled(true);
  await apiClient.POST('/auth/login', { body: { email: USER.email, password: PASSWORD } });
  login.mockResolvedValue('mfa');
  const router = renderAt('/login');
  fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: USER.email } });
  await click(/^continuar$/i);
  fireEvent.change(await screen.findByLabelText(/^contraseña/i), { target: { value: PASSWORD } });
  await click(/^iniciar sesión$|^ingresar$|^entrar$/i);
  await screen.findByRole('heading', { level: 1, name: /verificación en dos pasos/i });
  return router;
};

const confirmIdentity = async () => {
  const dialog = await screen.findByRole('dialog', { name: /confirma que eres tú/i });
  fireEvent.change(within(dialog).getByLabelText(/contraseña/i), { target: { value: PASSWORD } });
  fireEvent.click(within(dialog).getByRole('button', { name: /confirmar/i }));
};

describe('Verificación en dos pasos', { timeout: 30_000 }, () => {
  beforeEach(() => {
    startSession.mockClear();
    login.mockReset();
    setMockAuthUser(USER);
  });
  afterEach(cleanup);

  describe('acceso', () => {
    it('pide el código tras la contraseña y abre la sesión al pegarlo', async () => {
      const router = await reachSecondStep();
      expect(startSession).not.toHaveBeenCalled();
      expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
      pasteCode(MOCK_TOTP_CODE);
      await waitFor(() => expect(startSession).toHaveBeenCalledWith('mock_jwt_token_mfa', expect.objectContaining({ email: USER.email })));
      expect(router.state.location.search).toBe('');
    });

    it('anuncia el código errado y permite entrar con un código de recuperación', async () => {
      await reachSecondStep();
      pasteCode('000000');
      expect(await screen.findByRole('alert')).toHaveTextContent(/código incorrecto/i);
      expect(startSession).not.toHaveBeenCalled();
      await click(/usar un código de recuperación/i);
      fireEvent.change(screen.getByLabelText(/código de recuperación/i), { target: { value: MOCK_RECOVERY_CODES[0] } });
      await click(/^verificar$/i);
      await waitFor(() => expect(startSession).toHaveBeenCalled());
    });

    it('con el reto vencido vuelve al correo y lo explica', async () => {
      setMockMfaEnabled(true);
      renderAt('/acceso/retorno?status=ok&reason=mfa_required');
      await screen.findByRole('heading', { level: 1, name: /verificación en dos pasos/i });
      pasteCode(MOCK_TOTP_CODE);
      expect(await screen.findByRole('alert')).toHaveTextContent(/venció/i);
      expect(screen.getByLabelText(/correo electrónico/i)).toBeInTheDocument();
    });
  });

  describe('administración', () => {
    it('apagada, Métodos de acceso ofrece activarla y deja de anunciarla como «Próximamente»', async () => {
      renderAt(panelPath.accessMethods());
      expect(await screen.findByRole('link', { name: /activar verificación/i })).toHaveAttribute('href', panelPath.accessTwoFactor());
      expect(screen.getAllByText(/verificación en dos pasos/i)).toHaveLength(1);
    });

    it('el alta pide identidad, muestra QR y clave, y no termina sin confirmar que se guardaron los códigos', async () => {
      const router = renderAt(panelPath.accessTwoFactor());
      await click(/^empezar$/i);
      await confirmIdentity();
      expect(await screen.findByRole('img', { name: /código qr/i })).toHaveAttribute('src', expect.stringMatching(/^data:image\/svg/));
      expect(screen.getByRole('button', { name: /copiar clave/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /usar un código de recuperación/i })).toBeNull();
      pasteCode('000000');
      expect(await screen.findByRole('alert')).toHaveTextContent(/hora de tu teléfono/i);
      await waitFor(() => expect(screen.getByLabelText('Dígito 1 de 6')).not.toBeDisabled());
      pasteCode(MOCK_TOTP_CODE);
      expect(await screen.findByText(MOCK_RECOVERY_CODES[0] ?? '')).toBeInTheDocument();
      const finish = screen.getByRole('button', { name: /^terminar$/i });
      expect(finish).toBeDisabled();
      void router.navigate('/otra');
      const leaving = await screen.findByRole('dialog');
      expect(router.state.location.pathname).toBe(panelPath.accessTwoFactor());
      fireEvent.click(within(leaving).getByRole('button', { name: /seguir|cancelar|quedarme/i }));
      fireEvent.click(screen.getByRole('checkbox', { name: /ya guardé/i }));
      fireEvent.click(finish);
      await waitFor(() => expect(router.state.location.pathname).toBe(panelPath.accessMethods()));
      expect(await screen.findByText(/códigos de recuperación sin usar: 10/i)).toBeInTheDocument();
      expect(router.state.location.search).toBe('');
      expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).not.toContain(MOCK_REAUTH_TOKEN);
    });

    it('si el token vence durante el alta, se renueva y la activación sigue', async () => {
      let rejected = false;
      server.use(
        http.post('/api/v1/auth/mfa/totp/confirm', () => {
          if (rejected) return undefined;
          rejected = true;
          return HttpResponse.json({ code: 'unauthenticated', message: 'Token vencido', requestId: 'req_1' }, { status: 401 });
        }),
        http.post('/api/v1/auth/refresh', () => HttpResponse.json({ accessToken: 'renovado', expiresIn: 900 })),
      );
      renderAt(panelPath.accessTwoFactor());
      await click(/^empezar$/i);
      await confirmIdentity();
      await screen.findByRole('img', { name: /código qr/i });
      pasteCode(MOCK_TOTP_CODE);
      expect(await screen.findByText(MOCK_RECOVERY_CODES[0] ?? '')).toBeInTheDocument();
    });

    it('desactivar pide identidad y segundo factor, sin enviar al completar el código', async () => {
      setMockMfaEnabled(true);
      renderAt(panelPath.accessMethods());
      await click(/^desactivar$/i);
      await confirmIdentity();
      const dialog = await screen.findByRole('dialog', { name: /desactivar la verificación/i });
      pasteCode(MOCK_TOTP_CODE);
      expect(screen.getByRole('dialog', { name: /desactivar la verificación/i })).toBeInTheDocument();
      fireEvent.click(within(dialog).getByRole('button', { name: /sí, desactivar/i }));
      expect(await screen.findByRole('link', { name: /activar verificación/i })).toBeInTheDocument();
    });

    it('genera códigos nuevos y los muestra una vez', async () => {
      setMockMfaEnabled(true);
      renderAt(panelPath.accessMethods());
      await click(/generar códigos nuevos/i);
      await confirmIdentity();
      const dialog = await screen.findByRole('dialog', { name: /códigos de recuperación nuevos/i });
      pasteCode(MOCK_TOTP_CODE);
      fireEvent.click(within(dialog).getByRole('button', { name: /generar códigos nuevos/i }));
      const first = [...(MOCK_RECOVERY_CODES[0] ?? '')].reverse().join('');
      expect(await screen.findByText(first)).toBeInTheDocument();
      // Sin botón de cerrar: solo se sale confirmando que se guardaron.
      expect(within(screen.getByRole('dialog')).queryByRole('button', { name: /cerrar/i })).toBeNull();
      fireEvent.click(screen.getByRole('checkbox', { name: /ya guardé/i }));
      fireEvent.click(screen.getByRole('button', { name: /^terminar$/i }));
      await waitFor(() => expect(screen.queryByText(first)).toBeNull());
    });
  });
});
