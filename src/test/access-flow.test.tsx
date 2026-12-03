// @vitest-environment jsdom
import { panelPath } from '@/shared/navigation';
import { StrictMode } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { MOCK_SIGNUP_CODE, setMockAuthUser } from '@/mocks/authHandlers';
import { setCaptchaAdapter, initCaptcha } from '@/shared/captcha';
import { apiClient, setAccessToken } from '@/shared/api';
import { Login } from '@/features/auth/pages/Login';
import { AccessReturn } from '@/features/auth/pages/AccessReturn';
import { parseAccessReturn } from '@/features/auth/model/accessReturn';
import { SignupEmailStep } from '@/features/auth/components/SignupEmailStep';

const { startSession, login, googleEnabled, startGoogleAuth } = vi.hoisted(() => ({
  startSession: vi.fn(),

  startImpersonatedSession: vi.fn(),
  login: vi.fn(),
  googleEnabled: { value: false },
  startGoogleAuth: vi.fn(),
}));

vi.mock('@/features/auth/model/AuthContext', () => ({ useAuth: () => ({ startSession, login }) }));
vi.mock('@/features/auth/model/google', () => ({
  isGoogleAuthEnabled: () => googleEnabled.value,
  startGoogleAuth,
}));

const LocationProbe = () => {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
};

const wrap = (ui: React.ReactNode, path = '/login') => (
  <StrictMode>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={ui} />
          <Route path="/acceso/retorno" element={ui} />
          <Route path="/signup" element={<><h1>Pantalla de registro</h1><LocationProbe /></>} />
          <Route path="/bienvenida" element={<h1>Pantalla de bienvenida</h1>} />
          <Route path="/" element={<h1>Inicio del panel</h1>} />
          <Route path={panelPath.dashboard()} element={<h1>Inicio del panel</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  </StrictMode>
);

const goToPasswordStep = async (email = 'carlos@ejemplo.co') => {
  fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
  await screen.findByRole('heading', { level: 1, name: /acceso con contraseña/i });
};

const goToCodeStep = async () => {
  await goToPasswordStep();
  fireEvent.click(screen.getByRole('button', { name: /enviar código por correo/i }));
  await screen.findByRole('heading', { level: 1, name: /código de verificación/i });
};

const pasteCode = (code: string) => {
  fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => code } });
};

describe('Acceso con correo primero', { timeout: 30_000 }, () => {
  beforeEach(() => {
    startSession.mockClear();
    login.mockReset();
    startGoogleAuth.mockClear();
    googleEnabled.value = false;
  });
  afterEach(() => {
    initCaptcha();
    cleanup();
  });

  it('puts email before Google and offers password recovery after the email step', async () => {
    googleEnabled.value = true;
    render(wrap(<Login />));

    const continueButton = screen.getByRole('button', { name: /^continuar$/i });
    const separator = screen.getByText('o');
    const googleButton = screen.getByRole('button', { name: /continuar con google/i });
    expect(continueButton.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(separator.compareDocumentPosition(googleButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('link', { name: /recuperar contraseña/i })).toBeNull();

    await goToPasswordStep();
    expect(screen.getByRole('link', { name: /recuperar contraseña/i })).toHaveAttribute('href', '/forgot-password');
  });

  it('shows the same password step for any email and never asks the server about the account', async () => {
    let calls = 0;
    server.use(http.post('/api/v1/auth/otp/request', () => { calls += 1; return new HttpResponse(null, { status: 202 }); }));
    const stepFor = async (email: string) => {
      const { unmount } = render(wrap(<Login />));
      await goToPasswordStep(email);
      const labels = screen.getAllByRole('button').map((button) => button.textContent);
      expect(screen.getByText(email)).toBeInTheDocument();
      unmount();
      return labels;
    };
    expect(await stepFor('existe@ejemplo.co')).toEqual(await stepFor('no-existe@ejemplo.co'));
    expect(calls).toBe(0);
  });

  it('puts signup email and code before Google', () => {
    googleEnabled.value = true;
    render(wrap(<SignupEmailStep isSubmitting={false} onSubmit={vi.fn()} />));

    const sendCodeButton = screen.getByRole('button', { name: /enviar código/i });
    const separator = screen.getByText('o');
    const googleButton = screen.getByRole('button', { name: /continuar con google/i });
    expect(sendCodeButton.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(separator.compareDocumentPosition(googleButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('validates the email in Spanish before moving on', async () => {
    render(wrap(<Login />));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    expect(await screen.findByText(/correo electrónico inválido/i)).toBeInTheDocument();
  });

  it('moves the focus to the heading on each step', async () => {
    render(wrap(<Login />));
    await goToPasswordStep();
    expect(screen.getByRole('heading', { level: 1, name: /acceso con contraseña/i })).toHaveFocus();
  });

  it('logs in with the password and shows one neutral error when it fails', async () => {
    login.mockResolvedValueOnce('failed');
    render(wrap(<Login />));
    await goToPasswordStep();
    fireEvent.change(screen.getByLabelText(/^contraseña/i), { target: { value: 'incorrecta' } });
    fireEvent.click(screen.getByRole('button', { name: /^iniciar sesión$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/correo o contraseña incorrectos/i);
    expect(login).toHaveBeenCalledWith('carlos@ejemplo.co', 'incorrecta');
  });

  it('lets the person change the email from the password step', async () => {
    render(wrap(<Login />));
    await goToPasswordStep();
    fireEvent.click(screen.getByRole('button', { name: /cambiar/i }));
    expect(await screen.findByLabelText(/correo electrónico/i)).toHaveValue('carlos@ejemplo.co');
  });

  it('never requests a code with a made-up captcha token', async () => {
    setCaptchaAdapter({ execute: async () => ({ success: true }) });
    let called = false;
    server.use(http.post('/api/v1/auth/otp/request', () => { called = true; return new HttpResponse(null, { status: 202 }); }));
    render(wrap(<Login />));
    await goToPasswordStep();
    fireEvent.click(screen.getByRole('button', { name: /enviar código por correo/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/verificación de seguridad/i);
    expect(called).toBe(false);
  });

  it('logs in with the emailed code and starts the session in memory', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post('/api/v1/auth/otp/request', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ message: 'ok' }, { status: 202 }); }));
    render(wrap(<Login />));
    await goToCodeStep();
    expect(body).toMatchObject({ email: 'carlos@ejemplo.co', purpose: 'login' });
    expect(String(body.captchaToken)).toMatch(/^mock_captcha_token_login_/);
    pasteCode(MOCK_SIGNUP_CODE);
    expect(await screen.findByRole('heading', { name: 'Inicio del panel' })).toBeInTheDocument();
    expect(startSession).toHaveBeenCalledWith('mock_jwt_token_otp', expect.objectContaining({ email: 'carlos@ejemplo.co' }));
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('shows a single message for a wrong or expired code', async () => {
    render(wrap(<Login />));
    await goToCodeStep();
    pasteCode('000000');
    expect(await screen.findByRole('alert')).toHaveTextContent(/código incorrecto o vencido/i);
    expect(startSession).not.toHaveBeenCalled();
  });

  it('hides the code option and suggests password or Google when the email budget is spent', async () => {
    server.use(http.post('/api/v1/auth/otp/request', () => HttpResponse.json({ code: 'AUTH_CODE_UNAVAILABLE', message: 'x', requestId: 'req_u' }, { status: 503, headers: { 'Retry-After': '30' } })));
    render(wrap(<Login />));
    await goToPasswordStep();
    fireEvent.click(screen.getByRole('button', { name: /enviar código por correo/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/usa tu contraseña o google/i);
    expect(screen.queryByRole('button', { name: /enviar código por correo/i })).toBeNull();
    expect(screen.getByLabelText(/^contraseña/i)).toBeInTheDocument();
  });

  it('shows the Retry-After seconds when the code requests are rate limited', async () => {
    server.use(http.post('/api/v1/auth/otp/request', () => HttpResponse.json({ code: 'AUTH_RATE_LIMITED', message: 'x', requestId: 'req_rl' }, { status: 429, headers: { 'Retry-After': '42' } })));
    render(wrap(<Login />));
    await goToPasswordStep();
    fireEvent.click(screen.getByRole('button', { name: /enviar código por correo/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/espera 42 s/i);
  });

  it('hides «Continuar con Google» when the flag is off and starts OAuth when it is on', async () => {
    const { unmount } = render(wrap(<Login />));
    expect(screen.queryByRole('button', { name: /continuar con google/i })).toBeNull();
    unmount();

    googleEnabled.value = true;
    render(wrap(<Login />));
    fireEvent.click(screen.getByRole('button', { name: /continuar con google/i }));
    expect(startGoogleAuth).toHaveBeenCalledWith('login');
  });
});

describe('Retorno de Google', { timeout: 30_000 }, () => {
  beforeEach(() => {
    startSession.mockClear();
    setAccessToken(null);
  });
  afterEach(() => cleanup());

  it('parses only the closed catalog and treats anything else as a general failure', () => {
    expect(parseAccessReturn(new URLSearchParams('status=ok&reason=login'))).toEqual({ status: 'ok', reason: 'login' });
    expect(parseAccessReturn(new URLSearchParams('status=new&reason=google_signup_required'))).toEqual({ status: 'new', reason: 'google_signup_required' });
    expect(parseAccessReturn(new URLSearchParams('status=ok&reason=hacked'))).toEqual({ status: 'error', reason: 'oauth_failed' });
    expect(parseAccessReturn(new URLSearchParams('status=error&reason=rate_limited'))).toEqual({ status: 'error', reason: 'rate_limited' });
    expect(parseAccessReturn(new URLSearchParams(''))).toEqual({ status: 'error', reason: 'oauth_failed' });
  });

  it('gets the access token from /auth/refresh once and enters the panel', async () => {
    setMockAuthUser({
      id: 'usr_12345',
      email: 'carlos@ejemplo.co',
      fullName: 'Carlos Mendoza',
      role: 'owner',
      tenantId: 'tenant_1',
      companyName: 'Modas Medellín',
    });
    let refreshCalls = 0;
    server.use(http.post('/api/v1/auth/refresh', () => { refreshCalls += 1; return HttpResponse.json({ accessToken: 'mock_jwt_token_refreshed_789' }); }));
    render(wrap(<AccessReturn />, '/acceso/retorno?status=ok&reason=login'));
    expect(await screen.findByRole('heading', { name: 'Inicio del panel' })).toBeInTheDocument();
    expect(refreshCalls).toBe(1);
    expect(startSession).toHaveBeenCalledWith('mock_jwt_token_refreshed_789', expect.objectContaining({ id: 'usr_12345' }));
  });

  it('sends a brand-new account to the last signup step without tokens in the URL', async () => {
    render(wrap(<AccessReturn />, '/acceso/retorno?status=new&reason=google_signup_required'));
    expect(await screen.findByRole('heading', { name: 'Pantalla de registro' })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/signup$/);
    expect(startSession).not.toHaveBeenCalled();
  });

  it('goes to the welcome questions after a new Google signup', async () => {
    setMockAuthUser({
      id: 'usr_12345',
      email: 'carlos@ejemplo.co',
      fullName: 'Carlos Mendoza',
      role: 'owner',
      tenantId: 'tenant_1',
      companyName: 'Modas Medellín',
    });
    render(wrap(<AccessReturn />, '/acceso/retorno?status=ok&reason=welcome'));
    expect(await screen.findByRole('heading', { name: 'Pantalla de bienvenida' })).toBeInTheDocument();
  });

  it('shows a generic provider error with a way back and no session', async () => {
    render(wrap(<AccessReturn />, '/acceso/retorno?status=error&reason=oauth_failed&detalle=secreto'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/no pudimos completar el acceso con google/i);
    expect(screen.getByRole('link', { name: /volver al inicio de sesión/i })).toHaveAttribute('href', '/login');
    expect(startSession).not.toHaveBeenCalled();
  });

  it('no se queda en blanco si la red falla al confirmar la sesión', async () => {
    server.use(http.post('/api/v1/auth/refresh', () => HttpResponse.error()));
    render(wrap(<AccessReturn />, '/acceso/retorno?status=ok&reason=login'));
    expect(screen.getByText(/confirmando tu acceso/i)).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(/no pudimos completar el acceso con google/i);
    expect(startSession).not.toHaveBeenCalled();
  });

  it('explains rate limiting without inventing figures', async () => {
    render(wrap(<AccessReturn />, '/acceso/retorno?status=error&reason=rate_limited'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/demasiados intentos/i);
  });

  it('fails safely when the refresh cookie is not valid', async () => {
    server.use(http.post('/api/v1/auth/refresh', () => HttpResponse.json({ code: 'unauthenticated', message: 'x', requestId: 'r' }, { status: 401 })));
    render(wrap(<AccessReturn />, '/acceso/retorno?status=ok&reason=login'));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(startSession).not.toHaveBeenCalled();
  });
});

describe('Mock de sesión', () => {
  it('starts anonymous and only refreshes a session after a successful login', async () => {
    // El cliente convierte todo 401 en ApiError; la sesión anónima no se puede renovar.
    await expect(apiClient.POST('/auth/refresh')).rejects.toMatchObject({ status: 401 });

    const loginResponse = await apiClient.POST('/auth/login', {
      body: { email: 'carlos@ejemplo.co', password: 'clave-de-prueba' },
    });
    expect(loginResponse.response.status).toBe(200);

    const activeRefresh = await apiClient.POST('/auth/refresh');
    expect(activeRefresh.response.status).toBe(200);
    expect(activeRefresh.data?.accessToken).toBe('mock_jwt_token_refreshed_789');

    const currentUser = await apiClient.GET('/auth/me');
    expect(currentUser.data?.email).toBe('carlos@ejemplo.co');

    await apiClient.POST('/auth/logout');
    await expect(apiClient.POST('/auth/refresh')).rejects.toMatchObject({ status: 401 });
  });

});
