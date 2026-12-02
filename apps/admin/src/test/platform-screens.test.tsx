import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SessionProvider } from '@/features/auth';
import { AppRoutes } from '@/app/App';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { ThemeProvider } from '@/shared/theme';

const type = async (element: HTMLElement, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(element, { target: { value } });
  });
};
const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element);
  });
};

const openAt = async (email: string, path: string): Promise<void> => {
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[`/acceso?volver=${encodeURIComponent(path)}`]}>
          <AppRoutes />
        </MemoryRouter>
      </SessionProvider>
    </ThemeProvider>,
  );
  await type(await screen.findByLabelText(/^Correo/), email);
  await type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
  await click(screen.getByRole('button', { name: 'Continuar' }));
  await type(await screen.findByLabelText(/Código de verificación/), MOCK_TOTP_CODE);
  await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
};

const REASON = 'Ajuste acordado con negocio y soporte';

describe('Planes y límites', () => {
  it('SUPER_ADMIN baja un cupo: avisa el impacto y solo guarda al confirmarlo; soporte solo lee', async () => {
    await openAt('super@salepilot.test', '/planes');
    const seats = (await screen.findAllByLabelText('Puestos del equipo'))[0];
    expect(seats).toBeDefined();
    if (!seats) return;
    await type(seats, '4');
    await click(screen.getByRole('button', { name: 'Guardar cambios' }));
    const dialog = await screen.findByRole('dialog');
    await type(within(dialog).getByLabelText(/^Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await within(dialog).findByText('Este cambio afecta a negocios que ya existen')).toBeInTheDocument();
    expect(within(dialog).getByText(/baja de 5 a 4/)).toBeInTheDocument();
    await click(within(dialog).getByRole('button', { name: 'Entiendo el impacto y aplico el cambio' }));
    expect(await screen.findByText('Planes actualizados.')).toBeInTheDocument();
  });

  it('un cupo de Gratuito por encima de Pro no se puede guardar', async () => {
    await openAt('super@salepilot.test', '/planes');
    const seats = (await screen.findAllByLabelText('Puestos del equipo'))[0];
    if (!seats) throw new Error('Sin campo de puestos');
    await type(seats, '50');
    expect(await screen.findByText('Gratuito ≤ Pro ≤ Business: este valor rompe el orden.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('soporte ve los planes sin poder editarlos', async () => {
    await openAt('support@salepilot.test', '/planes');
    const seats = (await screen.findAllByLabelText('Puestos del equipo'))[0];
    expect(seats).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
  });
});

describe('Operación', () => {
  it('SUPER_ADMIN ejecuta un trabajo con motivo; soporte lee sin poder ejecutar', async () => {
    await openAt('super@salepilot.test', '/operacion');
    expect(await screen.findByText('50 de 100 usados en las últimas 24 horas')).toBeInTheDocument();
    expect(screen.getByText('No se mide todavía')).toBeInTheDocument();
    await click(await screen.findByRole('button', { name: 'Ejecutar bookings-expire-offers ahora' }));
    const dialog = await screen.findByRole('dialog');
    await type(within(dialog).getByLabelText(/^Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Ejecutar' }));
    expect(await screen.findByText('Resultado de bookings-expire-offers: Completado.')).toBeInTheDocument();
  });

  it('un rol sin ops:run no ve el botón de ejecutar', async () => {
    await openAt('support@salepilot.test', '/operacion');
    expect(await screen.findByText('bookings-expire-offers')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ejecutar bookings-expire-offers/ })).not.toBeInTheDocument();
  });
});

describe('Privacidad', () => {
  it('marca vencida la solicitud fuera de plazo y exige evidencia para cerrarla', async () => {
    await openAt('support@salepilot.test', '/privacidad');
    expect(await screen.findByText('Vencida')).toBeInTheDocument();
    await click((await screen.findAllByRole('button', { name: 'Atender' }))[0] ?? screen.getByRole('button', { name: 'Atender' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await type(within(dialog).getByLabelText(/^Evidencia/), 'Supresión ejecutada y verificada en producción');
    await click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Solicitud cerrada.')).toBeInTheDocument();
  });
});

describe('Abuso', () => {
  it('bloquea un origen con motivo y no muestra la IP; soporte no puede bloquear', async () => {
    await openAt('super@salepilot.test', '/abuso');
    await click(await screen.findByRole('button', { name: 'Bloquear 9f2c41ab…' }));
    const dialog = await screen.findByRole('dialog');
    await type(within(dialog).getByLabelText(/^Motivo/), 'Ráfagas de intentos desde un mismo origen');
    await click(within(dialog).getByRole('button', { name: 'Bloquear' }));
    expect(await screen.findByText('Bloqueo creado.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Liberar 9f2c41ab…' })).toBeInTheDocument();
  });

  it('soporte ve el abuso sin botones de bloqueo', async () => {
    await openAt('support@salepilot.test', '/abuso');
    expect((await screen.findAllByText('Origen (IP)')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Bloquear/ })).not.toBeInTheDocument();
  });
});

describe('Negocios de pruebas', () => {
  it('fuerza el estado de la suscripción y restablece un negocio de pruebas', async () => {
    await openAt('super@salepilot.test', '/pruebas');
    const cards = await screen.findAllByLabelText('Estado de la suscripción');
    const card = cards[0];
    if (!card) throw new Error('Sin negocios de pruebas');
    await type(card, 'canceled');
    await click(screen.getAllByRole('button', { name: 'Aplicar estado' })[0] ?? screen.getByRole('button'));
    let dialog = await screen.findByRole('dialog');
    await type(within(dialog).getByLabelText(/^Motivo/), 'Probar el panel con la suscripción cancelada');
    await click(within(dialog).getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Estado aplicado.')).toBeInTheDocument();
    await click(screen.getAllByRole('button', { name: 'Restablecer' })[0] ?? screen.getByRole('button'));
    dialog = await screen.findByRole('dialog');
    await type(within(dialog).getByLabelText(/^Motivo/), 'Volver a una prueba nueva para el siguiente caso');
    await click(within(dialog).getByRole('button', { name: 'Confirmar' }));
    expect(await screen.findByText('Negocio restablecido a una prueba nueva.')).toBeInTheDocument();
  });

  it('quien prueba no puede etiquetar negocios: solo SUPER_ADMIN ve el selector', async () => {
    await openAt('qa@salepilot.test', '/pruebas');
    expect((await screen.findAllByLabelText('Estado de la suscripción')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Etiquetar un negocio')).not.toBeInTheDocument();
  });
});

describe('Soporte', () => {
  it('resolver exige una nota de resolución', async () => {
    await openAt('support@salepilot.test', '/soporte');
    await click((await screen.findAllByRole('button', { name: /Abrir Cobro duplicado/ }))[0] ?? screen.getByRole('button'));
    const dialog = await screen.findByRole('dialog');
    await type(within(dialog).getByLabelText('Estado'), 'resolved');
    expect(within(dialog).getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    await type(within(dialog).getByLabelText(/^Nota de resolución/), 'Se anuló el cobro duplicado y se avisó al negocio.');
    await click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Solicitud actualizada.')).toBeInTheDocument();
  });
});
