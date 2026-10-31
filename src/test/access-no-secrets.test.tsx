// @vitest-environment jsdom
import { StrictMode, useState } from 'react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MOCK_SIGNUP_CODE } from '@/mocks/authHandlers';
import { getAccessToken } from '@/shared/api';
import { initCaptcha } from '@/shared/captcha';
import { RealtimeProvider } from '@/shared/realtime';
import { ToastProvider } from '@/shared/ui';
import { AuthProvider } from '@/features/auth/model/AuthContext';
import { Login } from '@/features/auth/pages/Login';

const EMAIL = 'carlos@ejemplo.co';
const PASSWORD = 'Contraseña-Secreta-1';

const LocationProbe = () => {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}${location.hash}`}</p>;
};

const Harness = () => {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }));
  return (
    <StrictMode>
      <QueryClientProvider client={client}>
        <RealtimeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter initialEntries={['/login']}>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="*" element={<><h1>Dentro del panel</h1><LocationProbe /></>} />
                </Routes>
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </RealtimeProvider>
      </QueryClientProvider>
    </StrictMode>
  );
};

/** Todo lo que el navegador guarda: claves y valores de localStorage y sessionStorage, más cookies legibles. */
const everythingStored = (): string => {
  const parts: string[] = [document.cookie];
  for (const storage of [window.localStorage, window.sessionStorage]) {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key !== null) parts.push(key, storage.getItem(key) ?? '');
    }
  }
  return parts.join('\n');
};

const goToPasswordStep = async () => {
  fireEvent.change(await screen.findByLabelText(/correo electrónico/i), { target: { value: EMAIL } });
  fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
  await screen.findByRole('heading', { level: 1, name: /acceso con contraseña/i });
};

const expectNothingSensitiveLeaked = (secrets: string[]) => {
  const stored = everythingStored();
  const url = screen.getByTestId('where').textContent ?? '';
  const token = getAccessToken();
  expect(token).toBeTruthy();
  for (const secret of [...secrets, token ?? '']) {
    expect(stored).not.toContain(secret);
    expect(url).not.toContain(secret);
    expect(window.location.href).not.toContain(secret);
  }
};

describe('Acceso: ningún token, contraseña ni código fuera de la memoria', { timeout: 30_000 }, () => {
  const consoleSpies = ['log', 'info', 'warn', 'error', 'debug'].map((method) => vi.spyOn(console, method as 'log').mockImplementation(() => undefined));

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    consoleSpies.forEach((spy) => spy.mockClear());
  });
  afterEach(() => {
    initCaptcha();
    cleanup();
  });

  it('con contraseña: el token vive solo en memoria y la contraseña no se guarda ni se escribe en logs', async () => {
    render(<Harness />);
    await goToPasswordStep();
    fireEvent.change(screen.getByLabelText(/^contraseña/i), { target: { value: PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /^iniciar sesión$/i }));
    await screen.findByRole('heading', { name: 'Dentro del panel' });
    await waitFor(() => expect(getAccessToken()).toBeTruthy());

    expectNothingSensitiveLeaked([PASSWORD]);
    const logged = consoleSpies.flatMap((spy) => spy.mock.calls.flat().map(String)).join('\n');
    expect(logged).not.toContain(PASSWORD);
    expect(logged).not.toContain(getAccessToken() ?? '');
  });

  it('con código por correo: ni el código ni el token quedan en el navegador', async () => {
    render(<Harness />);
    await goToPasswordStep();
    fireEvent.click(screen.getByRole('button', { name: /enviar código por correo/i }));
    await screen.findByRole('heading', { level: 1, name: /código de verificación/i });
    fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => MOCK_SIGNUP_CODE } });
    await screen.findByRole('heading', { name: 'Dentro del panel' });
    await waitFor(() => expect(getAccessToken()).toBeTruthy());

    expectNothingSensitiveLeaked([MOCK_SIGNUP_CODE]);
    const logged = consoleSpies.flatMap((spy) => spy.mock.calls.flat().map(String)).join('\n');
    expect(logged).not.toContain(MOCK_SIGNUP_CODE);
  });
});
