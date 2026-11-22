import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '@/app/App';
import { SessionProvider } from '@/features/auth';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { ThemeProvider } from '@/shared/theme';

/** Ayudas de las pruebas de pantalla: escribir, pulsar y entrar con una cuenta de prueba por la ruta pedida. */
export const typeInto = async (element: HTMLElement, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(element, { target: { value } });
  });
};

export const clickOn = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element);
  });
};

/** Inicia sesión (contraseña y TOTP simulados) y vuelve a `path`. */
export const openAs = async (email: string, path: string): Promise<void> => {
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[`/acceso?volver=${encodeURIComponent(path)}`]}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </ThemeProvider>,
  );
  await typeInto(await screen.findByLabelText(/^Correo/), email);
  await typeInto(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
  await clickOn(screen.getByRole('button', { name: 'Continuar' }));
  await typeInto(await screen.findByLabelText(/Código de verificación/), MOCK_TOTP_CODE);
  await clickOn(screen.getByRole('button', { name: 'Verificar y entrar' }));
};
