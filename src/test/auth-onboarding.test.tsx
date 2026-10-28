import { StrictMode } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ToastProvider } from '@/shared/ui';
import { setCaptchaAdapter, initCaptcha } from '@/shared/captcha';
import { Register } from '@/features/auth/pages/Register';
import { MOCK_SIGNUP_CODE, resetSignupMock } from '@/mocks/authHandlers';
import { OnboardingChecklist } from '@/features/onboarding/components/OnboardingChecklist';

const { startSession } = vi.hoisted(() => ({ startSession: vi.fn() }));

vi.mock('@/features/auth/model/AuthContext', () => ({ useAuth: () => ({ startSession }) }));

const wrap = (ui: React.ReactNode, path = '/') => (
  <StrictMode>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/login" element={<p>Pantalla de ingreso</p>} />
            <Route path="/bienvenida" element={<p>Pantalla de bienvenida</p>} />
            <Route path="*" element={ui} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>
);

const goToCodeStep = async () => {
  fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'carlos@ejemplo.co' } });
  fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
  await screen.findByRole('heading', { level: 1, name: /escribe el código/i });
};

const pasteCode = (code: string) => {
  fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => code } });
};

const goToDetailsStep = async () => {
  await goToCodeStep();
  pasteCode(MOCK_SIGNUP_CODE);
  await screen.findByRole('heading', { level: 1, name: /datos de tu negocio/i });
};

const fillDetails = () => {
  fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'Carlos Mendoza' } });
  fireEvent.change(screen.getByLabelText(/nombre del negocio/i), { target: { value: 'Modas Medellín' } });
};

describe('Registro', { timeout: 30_000 }, () => {
  beforeEach(() => {
    resetSignupMock();
    startSession.mockClear();
  });
  afterEach(() => initCaptcha());

  it('starts at the email step without promising trial days or a card-free trial', () => {
    render(wrap(<Register />));
    expect(screen.getByRole('heading', { level: 1, name: /crea tu cuenta/i })).toHaveFocus();
    expect(screen.getByText('Paso 1 de 3')).toBeInTheDocument();
    expect(screen.queryByText(/14 días/)).toBeNull();
    expect(screen.queryByText(/sin tarjeta/i)).toBeNull();
  });

  it('shows a Spanish validation message for an invalid email and does not call the server', async () => {
    let called = false;
    server.use(http.post('/api/v1/auth/signup', () => { called = true; return new HttpResponse(null, { status: 202 }); }));
    render(wrap(<Register />));
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'no-es-correo' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    expect(await screen.findByText(/correo electrónico inválido/i)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('never sends a made-up captcha token', async () => {
    setCaptchaAdapter({ execute: async () => ({ success: true }) });
    let called = false;
    server.use(http.post('/api/v1/auth/signup', () => { called = true; return new HttpResponse(null, { status: 202 }); }));
    render(wrap(<Register />));
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'carlos@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/verificación de seguridad/i);
    expect(called).toBe(false);
  });

  it('requests the code with the captcha token and moves to the neutral code step', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post('/api/v1/auth/signup', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ message: 'ok' }, { status: 202 }); }));
    render(wrap(<Register />));
    await goToCodeStep();
    expect(body.email).toBe('carlos@ejemplo.co');
    expect(String(body.captchaToken)).toMatch(/^mock_captcha_token_signup_/);
    expect(body).not.toHaveProperty('acceptedTerms');
    expect(screen.getByText(/si el correo puede recibir un código, enviamos uno a carlos@ejemplo\.co/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /escribe el código/i })).toHaveFocus();
    expect(screen.getByText(/puedes pedir otro código en \d+ s/i)).toBeInTheDocument();
  });

  it('shows one message for a wrong or expired code and stays on the code step', async () => {
    render(wrap(<Register />));
    await goToCodeStep();
    pasteCode('000000');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/código incorrecto o vencido/i);
    expect(alert).toHaveTextContent(/req_auth_code_invalid/);
    expect(screen.getByRole('heading', { level: 1, name: /escribe el código/i })).toBeInTheDocument();
  });

  it('accepts typing digits one by one and verifies when the sixth is entered', async () => {
    render(wrap(<Register />));
    await goToCodeStep();
    [...MOCK_SIGNUP_CODE].forEach((digit, index) => {
      fireEvent.change(screen.getByLabelText(`Dígito ${index + 1} de 6`), { target: { value: digit } });
    });
    expect(await screen.findByRole('heading', { level: 1, name: /datos de tu negocio/i })).toBeInTheDocument();
  });

  it('explains rate limiting with the Retry-After seconds and the request id', async () => {
    server.use(http.post('/api/v1/auth/signup', () => HttpResponse.json({ code: 'AUTH_RATE_LIMITED', message: 'x', requestId: 'req_rl_1' }, { status: 429, headers: { 'Retry-After': '45' } })));
    render(wrap(<Register />));
    fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'carlos@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/espera 45 s/i);
    expect(alert).toHaveTextContent(/req_rl_1/);
  });

  it('keeps the terms unchecked, shows the pending legal notice and validates in Spanish', async () => {
    render(wrap(<Register />));
    await goToDetailsStep();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByText(/términos y privacidad: pendiente/i)).toBeInTheDocument();
    expect(screen.getByText(/instrucción: no uses un texto inventado/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));
    expect(await screen.findByText(/el nombre completo debe tener al menos 2 caracteres/i)).toBeInTheDocument();
    expect(screen.getByText(/debes aceptar los términos/i)).toBeInTheDocument();
    expect(startSession).not.toHaveBeenCalled();
  });

  it('rejects a weak optional password but allows leaving it empty', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post('/api/v1/auth/signup/complete', async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ accessToken: 't', user: { id: 'u', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner', tenantId: 'ten', companyName: 'Modas Medellín' } }, { status: 201 });
    }));
    render(wrap(<Register />));
    await goToDetailsStep();
    fillDetails();
    fireEvent.change(screen.getByLabelText(/contraseña \(opcional\)/i), { target: { value: 'corta' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));
    expect(await screen.findByText(/al menos 8 caracteres/i)).toBeInTheDocument();
    expect(startSession).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/contraseña \(opcional\)/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));
    await waitFor(() => expect(startSession).toHaveBeenCalledTimes(1));
    expect(body).toEqual({ fullName: 'Carlos Mendoza', businessName: 'Modas Medellín', acceptTerms: true });
  });

  it('completes the signup, starts the session in memory and goes to the welcome questions', async () => {
    render(wrap(<Register />));
    await goToDetailsStep();
    fillDetails();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));
    expect(await screen.findByText('Pantalla de bienvenida')).toBeInTheDocument();
    expect(startSession).toHaveBeenCalledWith('mock_jwt_token_signup', expect.objectContaining({ email: 'carlos@ejemplo.co', role: 'owner' }), '/bienvenida');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('goes back to the email step when the signup session expired', async () => {
    server.use(http.post('/api/v1/auth/signup/complete', () => HttpResponse.json({ code: 'AUTH_SIGNUP_SESSION_EXPIRED', message: 'x', requestId: 'req_exp' }, { status: 401 })));
    render(wrap(<Register />));
    await goToDetailsStep();
    fillDetails();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/tu verificación venció/i);
    expect(await screen.findByRole('heading', { level: 1, name: /crea tu cuenta/i })).toBeInTheDocument();
  });
});



describe('Guía de activación', { timeout: 30_000 }, () => {
  beforeEach(() => db.reset());

  it('lists the server steps with real destinations and no invented durations', async () => {
    render(wrap(<OnboardingChecklist />));
    expect(await screen.findByText(/1\. Conectar canal/)).toBeInTheDocument();
    expect(screen.getByText('2 de 6 completados')).toBeInTheDocument();
    expect(screen.queryByText(/\d+ min/)).toBeNull();
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/channels', '/catalog', '/bot', '/bots/config', '/team', '/conversations']);
  });

  it('marks a step on the server and refreshes the progress from its answer', async () => {
    render(wrap(<OnboardingChecklist />));
    fireEvent.click(await screen.findByRole('button', { name: /marcar "configurar bot" como completado/i }));
    await waitFor(() => expect(db.onboardingProgress.steps.find((step) => step.id === 'configure_bot')?.completed).toBe(true));
    expect(await screen.findByText('3 de 6 completados')).toBeInTheDocument();
  });

  it('shows an error with a retry when the guide fails to load', async () => {
    server.use(http.get('/api/v1/onboarding/progress', () => HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'req_onb_1' }, { status: 500 }), { once: true }));
    render(wrap(<OnboardingChecklist />));
    expect(await screen.findByText(/req_onb_1/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByText(/1\. Conectar canal/)).toBeInTheDocument();
  });
});
