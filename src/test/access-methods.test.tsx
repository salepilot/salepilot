// @vitest-environment jsdom
import { StrictMode } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { MOCK_SIGNUP_CODE, MOCK_GOOGLE_IDENTITY_ID, MOCK_REAUTH_TOKEN, setMockAuthUser, setMockAccessMethods } from '@/mocks/authHandlers';
import { setCaptchaAdapter, initCaptcha } from '@/shared/captcha';
import { ToastProvider } from '@/shared/ui';
import { AccessMethods } from '@/features/auth/pages/AccessMethods';
import { AccessReturn } from '@/features/auth/pages/AccessReturn';

const { googleEnabled, redirectToProvider, startSession } = vi.hoisted(() => ({
  googleEnabled: { value: true },
  redirectToProvider: vi.fn(),
  startSession: vi.fn(),

  startImpersonatedSession: vi.fn(),
}));

vi.mock('@/features/auth/model/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1' }, startSession }),
}));
const { upcomingVisible } = vi.hoisted(() => ({ upcomingVisible: { value: true } }));
vi.mock('@/features/auth/model/accessMethods', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth/model/accessMethods')>()),
  isUpcomingMethodsVisible: () => upcomingVisible.value,
}));
vi.mock('@/features/auth/model/google', () => ({
  isGoogleAuthEnabled: () => googleEnabled.value,
  startGoogleAuth: vi.fn(),
  redirectToProvider,
}));

const LocationProbe = () => {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
};

const wrap = (path = '/acceso/metodos', state?: unknown) => (
  <StrictMode>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={[{ pathname: path.split('?')[0] ?? path, search: path.includes('?') ? `?${path.split('?')[1] ?? ''}` : '', state }]}>
          <LocationProbe />
          <Routes>
            <Route path="/acceso/metodos" element={<AccessMethods />} />
            <Route path="/acceso/retorno" element={<AccessReturn />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>
);

const pasteCode = (code: string) => {
  fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => code } });
};

const fillChange = (current: string, next: string, confirm = next) => {
  fireEvent.change(screen.getByLabelText(/contraseña actual/i), { target: { value: current } });
  fireEvent.change(screen.getByLabelText(/^nueva contraseña/i), { target: { value: next } });
  fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), { target: { value: confirm } });
  fireEvent.click(screen.getByRole('button', { name: /guardar contraseña/i }));
};

describe('Métodos de acceso', { timeout: 30_000 }, () => {
  beforeEach(() => {
    googleEnabled.value = true;
    redirectToProvider.mockReset();
    setMockAuthUser({ id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín' });
  });
  afterEach(() => {
    initCaptcha();
    cleanup();
  });

  it('shows a skeleton, then the methods, and moves the focus to the heading', async () => {
    render(wrap());
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
    expect(await screen.findByText(/tienes una contraseña/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /métodos de acceso/i })).toHaveFocus();
    expect(screen.getByText(/sin conectar/i)).toBeInTheDocument();
  });

  it('shows passkeys and two-step verification as disabled «Próximamente» items', async () => {
    render(wrap());
    const section = (await screen.findByRole('heading', { name: /^próximamente$/i })).closest('div');
    expect(section).not.toBeNull();
    expect(screen.getByText(/llaves de acceso/i)).toBeInTheDocument();
    expect(screen.getByText(/verificación en dos pasos/i)).toBeInTheDocument();
    expect(screen.getAllByText(/^próximamente$/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByRole('button', { name: /passkey|llave|dos pasos/i })).toBeNull();
  });

  it('hides the «Próximamente» card when the flag is off', async () => {
    upcomingVisible.value = false;
    try {
      render(wrap());
      await screen.findByText(/sin conectar/i);
      expect(screen.queryByRole('heading', { name: /^próximamente$/i })).toBeNull();
    } finally {
      upcomingVisible.value = true;
    }
  });

  it('shows an error with a retry when the profile cannot be loaded', async () => {
    server.use(http.get('/api/v1/auth/me', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'req_me_500' }, { status: 500 })));
    render(wrap());
    expect(await screen.findByRole('button', { name: /reintentar/i })).toBeInTheDocument();
  });

  it('hides the Google card when the flag is off', async () => {
    googleEnabled.value = false;
    render(wrap());
    await screen.findByText(/tienes una contraseña/i);
    expect(screen.queryByRole('heading', { name: /^google$/i })).toBeNull();
  });
});

describe('Contraseña', { timeout: 30_000 }, () => {
  beforeEach(() => {
    googleEnabled.value = true;
    setMockAuthUser({ id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín' });
  });
  afterEach(() => {
    initCaptcha();
    cleanup();
  });

  it('validates the new password in Spanish before calling the server', async () => {
    let calls = 0;
    server.use(http.put('/api/v1/auth/password', () => { calls += 1; return new HttpResponse(null, { status: 204 }); }));
    render(wrap());
    await screen.findByLabelText(/contraseña actual/i);
    fillChange('ClaveActual123', 'corta');
    expect(await screen.findByText(/al menos 8 caracteres/i)).toBeInTheDocument();
    fillChange('ClaveActual123', 'Clave1234', 'Otra12345');
    expect(await screen.findByText(/las contraseñas no coinciden/i)).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('explains a wrong current password without leaving the page', async () => {
    render(wrap());
    await screen.findByLabelText(/contraseña actual/i);
    fillChange('incorrecta1', 'Clave1234');
    expect(await screen.findByRole('alert')).toHaveTextContent(/la contraseña actual no es correcta/i);
  });

  it('changes the password and confirms it', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.put('/api/v1/auth/password', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return new HttpResponse(null, { status: 204 }); }));
    render(wrap());
    await screen.findByLabelText(/contraseña actual/i);
    fillChange('ClaveActual123', 'Clave1234');
    expect(await screen.findByText(/contraseña guardada/i)).toBeInTheDocument();
    expect(body).toEqual({ currentPassword: 'ClaveActual123', newPassword: 'Clave1234' });
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('sets a first password with a code sent to the session email', async () => {
    setMockAccessMethods({ password: false, google: true });
    let sent: Record<string, unknown> = {};
    let saved: Record<string, unknown> = {};
    server.use(
      http.post('/api/v1/auth/forgot-password', async ({ request }) => { sent = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ message: 'ok' }, { status: 202 }); }),
      http.put('/api/v1/auth/password', async ({ request }) => { saved = (await request.json()) as Record<string, unknown>; return new HttpResponse(null, { status: 204 }); }),
    );
    render(wrap());
    expect(await screen.findByText(/aún no tienes contraseña/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /poner una contraseña/i }));
    await screen.findByText(/enviamos un código a carlos@ejemplo\.co/i);
    expect(sent.email).toBe('carlos@ejemplo.co');
    expect(String(sent.captchaToken)).toMatch(/^mock_captcha_token_set_password_/);

    pasteCode(MOCK_SIGNUP_CODE);
    fireEvent.change(await screen.findByLabelText(/^contraseña/i), { target: { value: 'Clave1234' } });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), { target: { value: 'Clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: /actualizar contraseña/i }));
    expect(await screen.findByText(/contraseña guardada/i)).toBeInTheDocument();
    expect(saved).toEqual({ reauthCode: MOCK_SIGNUP_CODE, newPassword: 'Clave1234' });
  });

  it('never asks for the code with a made-up captcha token', async () => {
    setMockAccessMethods({ password: false, google: true });
    setCaptchaAdapter({ execute: async () => ({ success: true }) });
    render(wrap());
    fireEvent.click(await screen.findByRole('button', { name: /poner una contraseña/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/verificación de seguridad/i);
  });

  it('goes back to the code step when the server rejects the code', async () => {
    setMockAccessMethods({ password: false, google: true });
    render(wrap());
    fireEvent.click(await screen.findByRole('button', { name: /poner una contraseña/i }));
    await screen.findByText(/enviamos un código/i);
    pasteCode('000000');
    fireEvent.change(await screen.findByLabelText(/^contraseña/i), { target: { value: 'Clave1234' } });
    fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), { target: { value: 'Clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: /actualizar contraseña/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/código incorrecto o vencido/i);
    expect(await screen.findByLabelText('Dígito 1 de 6')).toBeInTheDocument();
  });
});

describe('Google', { timeout: 30_000 }, () => {
  beforeEach(() => {
    googleEnabled.value = true;
    redirectToProvider.mockReset();
    setMockAuthUser({ id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'tenant_1', companyName: 'Modas Medellín' });
  });
  afterEach(() => cleanup());

  it('links Google by sending the person to the URL the server returned', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post('/api/v1/auth/google/link', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=x' }); }));
    render(wrap());
    fireEvent.click(await screen.findByRole('button', { name: /vincular google/i }));
    // Antes de vincular se confirma la identidad con la contraseña (reautenticación).
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/confirma que eres tú/i)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/tu contraseña/i), { target: { value: 'ClaveActual123' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^confirmar$/i }));
    await waitFor(() => expect(redirectToProvider).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?client_id=x'));
    expect(body).toEqual({ returnTo: '/acceso/metodos', reauthToken: MOCK_REAUTH_TOKEN });
  });

  it('does not link Google when the password is wrong', async () => {
    render(wrap());
    fireEvent.click(await screen.findByRole('button', { name: /vincular google/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/tu contraseña/i), { target: { value: 'incorrecta' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^confirmar$/i }));
    expect(await within(dialog).findByText(/la contraseña no es correcta/i)).toBeInTheDocument();
    expect(redirectToProvider).not.toHaveBeenCalled();
  });

  it('asks for confirmation before disconnecting and then disconnects', async () => {
    setMockAccessMethods({ password: true, google: true });
    let deleted = '';
    server.use(http.delete('/api/v1/auth/identities/:id', ({ params }) => { deleted = String(params.id); return new HttpResponse(null, { status: 204 }); }));
    render(wrap());
    expect(await screen.findByText(/conectado con google/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^desconectar$/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/¿desconectar google\?/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /sí, desconectar/i }));
    expect(await screen.findByText(/google quedó desconectado/i)).toBeInTheDocument();
    expect(deleted).toBe(MOCK_GOOGLE_IDENTITY_ID);
  });

  it('refuses to remove the last access method and explains why', async () => {
    setMockAccessMethods({ password: false, google: true });
    render(wrap());
    fireEvent.click(await screen.findByRole('button', { name: /^desconectar$/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /sí, desconectar/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/no puedes quitar tu único método de acceso/i);
    expect(screen.getByText(/conectado con google/i)).toBeInTheDocument();
  });

  it('announces the link once when the person comes back from Google', async () => {
    render(wrap('/acceso/metodos', { identityLinked: true }));
    expect(await screen.findByText(/google quedó conectado/i)).toBeInTheDocument();
  });

  it('sends ok/identity_linked from the return screen back to the methods page', async () => {
    render(wrap('/acceso/retorno?status=ok&reason=identity_linked'));
    expect(await screen.findByRole('heading', { level: 1, name: /métodos de acceso/i })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/acceso\/metodos$/);
    expect(await screen.findByText(/google quedó conectado/i)).toBeInTheDocument();
  });
});
