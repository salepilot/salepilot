// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe } from 'jest-axe';
import { MOCK_SIGNUP_CODE } from '@/mocks/authHandlers';
import { initCaptcha } from '@/shared/captcha';
import { Login } from '@/features/auth/pages/Login';
import { Register } from '@/features/auth/pages/Register';
import { ForgotPassword } from '@/features/auth/pages/ForgotPassword';

vi.mock('@/features/auth/model/AuthContext', () => ({
  useAuth: () => ({ startSession: vi.fn(), login: vi.fn() }),
}));

const EMAIL = 'carlos@ejemplo.co';

const wrap = (ui: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const typeEmail = (button = /^continuar$/i) => {
  fireEvent.change(screen.getByLabelText(/correo electrónico/i), { target: { value: EMAIL } });
  fireEvent.click(screen.getByRole('button', { name: button }));
};

const pasteCode = () => {
  fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => MOCK_SIGNUP_CODE } });
};

const expectNoViolations = async (container: HTMLElement) => {
  const results = await axe(container);
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
};

describe('Accesibilidad automática de las pantallas de acceso y registro (axe)', { timeout: 30_000 }, () => {
  afterEach(() => {
    initCaptcha();
    cleanup();
  });

  it('acceso, paso 1 (correo y Google)', async () => {
    const { container } = render(wrap(<Login />));
    await screen.findByRole('heading', { level: 1 });
    await expectNoViolations(container);
  });

  it('acceso, paso 2 (contraseña)', async () => {
    const { container } = render(wrap(<Login />));
    typeEmail();
    await screen.findByRole('heading', { level: 1, name: /acceso con contraseña/i });
    await expectNoViolations(container);
  });

  it('acceso, código de 6 dígitos', async () => {
    const { container } = render(wrap(<Login />));
    typeEmail();
    await screen.findByRole('heading', { level: 1, name: /acceso con contraseña/i });
    fireEvent.click(screen.getByRole('button', { name: /enviar código por correo/i }));
    await screen.findByRole('heading', { level: 1, name: /código de verificación/i });
    await expectNoViolations(container);
  });

  it('registro, paso 1 (correo)', async () => {
    const { container } = render(wrap(<Register />));
    await screen.findByRole('heading', { level: 1 });
    await expectNoViolations(container);
  });

  it('registro, paso 2 (código) y paso 3 (datos y términos)', async () => {
    const { container } = render(wrap(<Register />));
    typeEmail(/enviar código/i);
    await screen.findByLabelText('Dígito 1 de 6');
    await expectNoViolations(container);
    pasteCode();
    await screen.findByLabelText(/nombre del negocio/i);
    await expectNoViolations(container);
  });

  it('recuperar contraseña', async () => {
    const { container } = render(wrap(<ForgotPassword />));
    await screen.findByRole('heading', { level: 1 });
    await expectNoViolations(container);
  });
});
