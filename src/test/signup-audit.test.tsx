// @vitest-environment jsdom
import { useState } from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MOCK_SIGNUP_CODE } from '@/mocks/authHandlers';
import { RealtimeProvider } from '@/shared/realtime';
import { ToastProvider } from '@/shared/ui';
import { AuthProvider } from '@/features/auth/model/AuthContext';
import { Register } from '@/features/auth/pages/Register';
import { SignupDetailsStep } from '@/features/auth/components/SignupDetailsStep';
import { googleSignupResumeState } from '@/features/auth/model/signupResume';

const Harness = ({ state }: { state?: Record<string, string> }) => {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <RealtimeProvider>
        <ToastProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={[{ pathname: '/signup', state }]}>
              <Routes>
                <Route path="/signup" element={<Register />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </RealtimeProvider>
    </QueryClientProvider>
  );
};

const renderStep = (props: Partial<React.ComponentProps<typeof SignupDetailsStep>> = {}) =>
  render(
    <MemoryRouter>
      <SignupDetailsStep email="nueva@empresa.co" isSubmitting={false} onSubmit={vi.fn()} onChangeEmail={vi.fn()} {...props} />
    </MemoryRouter>,
  );

describe('Registro: paso 3 (datos del negocio)', () => {
  afterEach(() => cleanup());

  it('dice que el correo está verificado y ofrece corregirlo con un control de al menos 44 px', () => {
    renderStep();
    expect(screen.getByText('Correo verificado')).toBeInTheDocument();
    expect(screen.getByText('nueva@empresa.co')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cambiar correo/i })).toHaveClass('min-h-[44px]');
  });

  it('con Google, si aún no hay correo, no pinta una caja vacía ni el botón de cambiar', () => {
    renderStep({ email: '' });
    expect(screen.queryByText('Correo verificado')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cambiar correo/i })).not.toBeInTheDocument();
  });

  it('entrega lo escrito al corregir el correo y lo vuelve a poner al regresar, sin guardar la contraseña', () => {
    const onChangeEmail = vi.fn();
    const first = renderStep({ onChangeEmail });
    fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'Laura Gómez' } });
    fireEvent.change(screen.getByLabelText(/nombre del negocio/i), { target: { value: 'Dulces Laura' } });
    fireEvent.change(screen.getByLabelText(/^contraseña/i), { target: { value: 'Secreta123' } });
    fireEvent.click(screen.getByRole('button', { name: /cambiar correo/i }));
    expect(onChangeEmail).toHaveBeenCalledWith({ fullName: 'Laura Gómez', businessName: 'Dulces Laura' });
    first.unmount();

    renderStep({ initialDraft: { fullName: 'Laura Gómez', businessName: 'Dulces Laura' } });
    expect(screen.getByLabelText(/nombre completo/i)).toHaveValue('Laura Gómez');
    expect(screen.getByLabelText(/nombre del negocio/i)).toHaveValue('Dulces Laura');
    expect(screen.getByLabelText(/^contraseña/i)).toHaveValue('');
  });

  it('permite ver y ocultar la contraseña', () => {
    renderStep();
    const password = screen.getByLabelText(/^contraseña/i);
    expect(password).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(password).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('mantiene el aviso legal de suscripción y Habeas Data, con los términos sin marcar', () => {
    renderStep();
    expect(screen.getByRole('note')).toHaveTextContent(/habeas data/i);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getAllByRole('link').length).toBeGreaterThanOrEqual(2);
  });
});

describe('Registro: recorrido completo', { timeout: 30_000 }, () => {
  afterEach(() => cleanup());

  it('avisa cuándo vence el código y conserva lo escrito al corregir el correo', async () => {
    render(<Harness />);

    fireEvent.change(await screen.findByLabelText(/correo electrónico/i), { target: { value: 'nuevo@ejemplo.co' } });
    fireEvent.click(screen.getByRole('button', { name: /enviar código/i }));
    await screen.findByRole('heading', { level: 1, name: /código de verificación/i });
    expect(screen.getByText(/el código vence a los 10 minutos/i)).toBeInTheDocument();
    fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => MOCK_SIGNUP_CODE } });

    fireEvent.change(await screen.findByLabelText(/nombre completo/i), { target: { value: 'Laura Gómez' } });
    fireEvent.change(screen.getByLabelText(/nombre del negocio/i), { target: { value: 'Dulces Laura' } });
    fireEvent.click(screen.getByRole('button', { name: /cambiar correo/i }));

    fireEvent.click(await screen.findByRole('button', { name: /enviar código/i }));
    await screen.findByRole('heading', { level: 1, name: /código de verificación/i });
    fireEvent.paste(screen.getByLabelText('Dígito 1 de 6'), { clipboardData: { getData: () => MOCK_SIGNUP_CODE } });

    expect(await screen.findByLabelText(/nombre completo/i)).toHaveValue('Laura Gómez');
    expect(screen.getByLabelText(/nombre del negocio/i)).toHaveValue('Dulces Laura');
  });

  it('tras volver de Google entra directo al paso 3 y no muestra una caja de correo vacía', async () => {
    render(<Harness state={googleSignupResumeState} />);
    expect(await screen.findByRole('heading', { level: 1, name: /datos de tu negocio/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cambiar correo/i })).not.toBeInTheDocument();
  });
});
