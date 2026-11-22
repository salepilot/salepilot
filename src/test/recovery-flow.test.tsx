// @vitest-environment jsdom
import { StrictMode } from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { MOCK_SIGNUP_CODE, MOCK_RESET_TOKEN } from '@/mocks/authHandlers';
import { setCaptchaAdapter, initCaptcha } from '@/shared/captcha';
import { ForgotPassword } from '@/features/auth/pages/ForgotPassword';
import { ResetPassword } from '@/features/auth/pages/ResetPassword';

const LocationProbe = () => {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
};

const wrap = (path: string) => (
  <StrictMode>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <Routes>
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/login" element={<h1>Pantalla de ingreso</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  </StrictMode>
);

const sendEmail = async () => {
  fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'carlos@ejemplo.co' } });
  fireEvent.click(screen.getByRole('button', { name: /^enviar instrucciones$/i }));
  await screen.findByRole('heading', { level: 1, name: /código de recuperación/i });
};

const pasteCode = (code: string) => {
  fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => code } });
};

const goToPasswordStep = async () => {
  await sendEmail();
  pasteCode(MOCK_SIGNUP_CODE);
  await screen.findByRole('heading', { level: 1, name: /nueva contraseña/i });
};

const submitNewPassword = (password: string, confirm = password) => {
  fireEvent.change(screen.getByLabelText(/^contraseña/i), { target: { value: password } });
  fireEvent.change(screen.getByLabelText(/confirmar contraseña/i), { target: { value: confirm } });
  fireEvent.click(screen.getByRole('button', { name: /actualizar contraseña/i }));
};

describe('Recuperar contraseña con código', { timeout: 30_000 }, () => {
  afterEach(() => {
    initCaptcha();
    cleanup();
  });

  it('validates the email in Spanish and does not call the server', async () => {
    let called = false;
    server.use(http.post('/api/v1/auth/forgot-password', () => { called = true; return new HttpResponse(null, { status: 202 }); }));
    render(wrap('/forgot-password'));
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'no-es-correo' } });
    fireEvent.click(screen.getByRole('button', { name: /^enviar instrucciones$/i }));
    expect(await screen.findByText(/correo electrónico inválido/i)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('never asks for instructions with a made-up captcha token', async () => {
    setCaptchaAdapter({ execute: async () => ({ success: true }) });
    let called = false;
    server.use(http.post('/api/v1/auth/forgot-password', () => { called = true; return new HttpResponse(null, { status: 202 }); }));
    render(wrap('/forgot-password'));
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'carlos@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /^enviar instrucciones$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/verificación de seguridad/i);
    expect(called).toBe(false);
  });

  it('sends email and captcha, then shows the neutral code step with focus on the heading', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post('/api/v1/auth/forgot-password', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ message: 'ok' }, { status: 202 }); }));
    render(wrap('/forgot-password'));
    await sendEmail();
    expect(body.email).toBe('carlos@ejemplo.co');
    expect(String(body.captchaToken)).toMatch(/^mock_captcha_token_forgot_password_/);
    expect(screen.getByText(/si el correo puede recibir instrucciones, enviamos un enlace y un código a carlos@ejemplo\.co/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /código de recuperación/i })).toHaveFocus();
  });

  it('asks for a strong matching password before resetting', async () => {
    let calls = 0;
    server.use(http.post('/api/v1/auth/reset-password', () => { calls += 1; return HttpResponse.json({ message: 'ok' }); }));
    render(wrap('/forgot-password'));
    await goToPasswordStep();
    submitNewPassword('corta');
    expect(await screen.findByText(/al menos 8 caracteres/i)).toBeInTheDocument();
    submitNewPassword('sololetras', 'sololetras');
    expect(await screen.findByText(/al menos un número/i)).toBeInTheDocument();
    submitNewPassword('Clave1234', 'Otra12345');
    expect(await screen.findByText(/las contraseñas no coinciden/i)).toBeInTheDocument();
    expect(calls).toBe(0);
  });

  it('resets with email + code, does not log in and leaves nothing in browser storage', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post('/api/v1/auth/reset-password', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ message: 'ok' }); }));
    render(wrap('/forgot-password'));
    await goToPasswordStep();
    submitNewPassword('Clave1234');
    expect(await screen.findByRole('heading', { level: 1, name: /todo listo/i })).toHaveFocus();
    expect(body).toEqual({ email: 'carlos@ejemplo.co', code: MOCK_SIGNUP_CODE, newPassword: 'Clave1234' });
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: /ir al inicio de sesión/i }));
    expect(await screen.findByRole('heading', { name: 'Pantalla de ingreso' })).toBeInTheDocument();
  });

  it('rejects a wrong code at the code step, before asking for the password', async () => {
    render(wrap('/forgot-password'));
    await sendEmail();
    pasteCode('000000');
    expect(await screen.findByRole('alert')).toHaveTextContent(/código incorrecto o vencido/i);
    expect(screen.getByRole('heading', { level: 1, name: /código de recuperación/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: /nueva contraseña/i })).not.toBeInTheDocument();
  });

  it('goes back to the code step when the code expires between verifying and saving', async () => {
    server.use(http.post('/api/v1/auth/reset-password', () => HttpResponse.json({ code: 'AUTH_CODE_INVALID', message: 'x', requestId: 'req_c' }, { status: 400 })));
    render(wrap('/forgot-password'));
    await sendEmail();
    pasteCode(MOCK_SIGNUP_CODE);
    await screen.findByRole('heading', { level: 1, name: /nueva contraseña/i });
    submitNewPassword('Clave1234');
    expect(await screen.findByRole('alert')).toHaveTextContent(/código incorrecto o vencido/i);
    expect(await screen.findByRole('heading', { level: 1, name: /código de recuperación/i })).toBeInTheDocument();
  });

  it('shows the Retry-After seconds when requests are rate limited', async () => {
    server.use(http.post('/api/v1/auth/forgot-password', () => HttpResponse.json({ code: 'AUTH_RATE_LIMITED', message: 'x', requestId: 'req_rl' }, { status: 429, headers: { 'Retry-After': '37' } })));
    render(wrap('/forgot-password'));
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'carlos@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /^enviar instrucciones$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/espera 37 s/i);
  });
});

describe('Restablecer con enlace', { timeout: 30_000 }, () => {
  afterEach(() => cleanup());

  it('resets with the link token and removes the token from the URL', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post('/api/v1/auth/reset-password', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ message: 'ok' }); }));
    render(wrap(`/reset-password?token=${MOCK_RESET_TOKEN}`));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/reset-password$/));
    submitNewPassword('Clave1234');
    expect(await screen.findByRole('heading', { level: 1, name: /todo listo/i })).toBeInTheDocument();
    expect(body).toEqual({ token: MOCK_RESET_TOKEN, newPassword: 'Clave1234' });
  });

  it('explains an expired or invalid link instead of a wrong code', async () => {
    render(wrap('/reset-password?token=vencido'));
    await screen.findByLabelText(/^contraseña/i);
    submitNewPassword('Clave1234');
    expect(await screen.findByRole('alert')).toHaveTextContent(/el enlace ha vencido o es inválido/i);
  });

  it('shows the invalid link screen when there is no token', async () => {
    render(wrap('/reset-password'));
    expect(await screen.findByRole('heading', { level: 1, name: /enlace inválido/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /solicitar nuevo enlace/i })).toBeInTheDocument();
  });
});
