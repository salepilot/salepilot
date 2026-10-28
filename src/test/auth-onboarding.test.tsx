import { StrictMode } from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { ToastProvider } from '@/shared/ui';
import { setCaptchaAdapter, initCaptcha } from '@/shared/captcha';
import { Register } from '@/features/auth/pages/Register';
import { VerifyEmail } from '@/features/auth/pages/VerifyEmail';
import { OnboardingChecklist } from '@/features/onboarding/components/OnboardingChecklist';

const wrap = (ui: React.ReactNode, path = '/') => (
  <StrictMode>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/login" element={<p>Pantalla de ingreso</p>} />
            <Route path="/onboarding" element={<p>Pantalla de activación</p>} />
            <Route path="*" element={ui} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>
);

const fill = () => {
  fireEvent.change(screen.getByLabelText(/nombre de la empresa/i), { target: { value: 'Modas Medellín' } });
  fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'Carlos Mendoza' } });
  fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: 'carlos@ejemplo.co' } });
  fireEvent.change(screen.getByLabelText(/^contraseña/i), { target: { value: 'clave1234' } });
};

describe('Registro', { timeout: 30_000 }, () => {
  afterEach(() => initCaptcha());

  it('starts with the terms unchecked and shows Spanish validation messages', async () => {
    render(wrap(<Register />));
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta y comenzar gratis/i }));
    expect(await screen.findByText(/el nombre de la empresa debe tener al menos 2 caracteres/i)).toBeInTheDocument();
    expect(screen.getByText(/debes aceptar los términos/i)).toBeInTheDocument();
  });

  it('does not promise trial days or a Pro plan that the server has not confirmed', () => {
    render(wrap(<Register />));
    expect(screen.queryByText(/14 días/)).toBeNull();
    expect(screen.queryByText(/sin tarjeta/i)).toBeNull();
  });

  it('never sends a made-up captcha token', async () => {
    setCaptchaAdapter({ execute: async () => ({ success: true }) });
    let called = false;
    server.use(http.post('/api/v1/auth/signup', () => { called = true; return HttpResponse.json({ message: 'x' }); }));
    render(wrap(<Register />));
    fill();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta y comenzar gratis/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/verificación de seguridad/i);
    expect(called).toBe(false);
  });

  it('shows the neutral confirmation using the trial days that the server defines', async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post('/api/v1/auth/signup', async ({ request }) => { body = (await request.json()) as Record<string, unknown>; return HttpResponse.json({ message: 'ok' }); }));
    render(wrap(<Register />));
    fill();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta y comenzar gratis/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /revisa tu correo/i })).toBeInTheDocument();
    const proTrialDays = db.billingPlans.find((plan) => plan.id === 'plan_pro')?.trialDays;
    expect(screen.getByText(new RegExp(`prueba de ${proTrialDays} días`))).toBeInTheDocument();
    expect(String(body.captchaToken)).toMatch(/^mock_captcha_token_signup_/);
    expect(body.acceptedTerms).toBe(true);
  });

  it('explains rate limiting and shows the request id', async () => {
    server.use(http.post('/api/v1/auth/signup', () => HttpResponse.json({ code: 'rate_limited', message: 'x', requestId: 'req_reg_1' }, { status: 429 })));
    render(wrap(<Register />));
    fill();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /crear cuenta y comenzar gratis/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/demasiados intentos de registro/i);
    expect(alert).toHaveTextContent(/req_reg_1/);
  });
});

describe('Verificación de correo', { timeout: 30_000 }, () => {
  it('consumes the one-time token only once even when React mounts twice', async () => {
    let calls = 0;
    server.use(http.post('/api/v1/auth/verify-email', () => { calls += 1; return HttpResponse.json({ message: 'ok' }); }));
    render(wrap(<VerifyEmail />, '/verify-email?token=abc'));
    expect(await screen.findByRole('heading', { level: 1, name: /correo verificado/i })).toBeInTheDocument();
    expect(calls).toBe(1);
    expect(screen.queryByText(/14 días/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /configurar mi negocio/i }));
    expect(await screen.findByText('Pantalla de activación')).toBeInTheDocument();
  });

  it('offers a new link when the token expired', async () => {
    server.use(http.post('/api/v1/auth/verify-email', () => HttpResponse.json({ code: 'token_expired', message: 'x', requestId: 'r' }, { status: 410 })));
    render(wrap(<VerifyEmail />, '/verify-email?token=viejo'));
    expect(await screen.findByRole('heading', { level: 1, name: /el enlace venció/i })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/correo registrado/i), { target: { value: 'carlos@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /reenviar correo de verificación/i }));
    expect(await screen.findByText(/se ha reenviado el mensaje/i)).toBeInTheDocument();
    expect(screen.getByText(/puedes pedir un nuevo enlace en 60 segundos/i)).toBeInTheDocument();
  });

  it('shows an invalid link without calling the server when there is no token', async () => {
    let calls = 0;
    server.use(http.post('/api/v1/auth/verify-email', () => { calls += 1; return HttpResponse.json({ message: 'ok' }); }));
    render(wrap(<VerifyEmail />, '/verify-email'));
    expect(await screen.findByRole('heading', { level: 1, name: /enlace no válido/i })).toBeInTheDocument();
    expect(calls).toBe(0);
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
