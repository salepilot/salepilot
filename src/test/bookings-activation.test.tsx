import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/mocks/db';
import { ServicesRequired } from '@/features/bookings';
import { ServicesSection } from '@/features/store-settings/components/ServicesSection';

let currentRole: 'owner' | 'viewer' = 'owner';
const SLOW = { timeout: 12000 };

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'a@b.co', fullName: 'Ana', role: currentRole, tenantId: 'tenant_1' },
    isAuthenticated: true,
  }),
}));

const renderWithClient = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('Agenda: solo para negocios que venden servicios', () => {
  beforeEach(() => {
    currentRole = 'owner';
    db.reset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('con servicios activos muestra la agenda sin pedir nada', async () => {
    renderWithClient(
      <ServicesRequired>
        <p>contenido de la agenda</p>
      </ServicesRequired>,
    );
    expect(await screen.findByText('contenido de la agenda', undefined, SLOW)).toBeInTheDocument();
  });

  it('sin servicios explica por qué y quien administra la activa desde la misma pantalla', async () => {
    db.bookings.sellsServicesDeclared = false;
    renderWithClient(
      <ServicesRequired>
        <p>contenido de la agenda</p>
      </ServicesRequired>,
    );
    expect(await screen.findByRole('heading', { level: 1, name: /la agenda es para negocios que venden servicios/i }, SLOW)).toBeInTheDocument();
    expect(screen.queryByText('contenido de la agenda')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /activar agenda/i }));
    expect(await screen.findByText('contenido de la agenda', undefined, SLOW)).toBeInTheDocument();
    expect(db.bookings.sellsServicesDeclared).toBe(true);
  });

  it('quien no administra ve a quién pedirlo y no tiene botón de activar', async () => {
    currentRole = 'viewer';
    db.bookings.sellsServicesDeclared = false;
    renderWithClient(
      <ServicesRequired>
        <p>contenido de la agenda</p>
      </ServicesRequired>,
    );
    expect(await screen.findByText(/pídele al propietario o a la administración/i, undefined, SLOW)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /activar agenda/i })).not.toBeInTheDocument();
  });

  it('el interruptor de «Mi tienda» apaga la agenda y avisa si hay reservas abiertas', async () => {
    renderWithClient(<ServicesSection canEdit />);
    const toggle = await screen.findByRole('switch', { name: /vendo servicios con cita/i }, SLOW);
    expect(toggle).toBeChecked();

    fireEvent.click(toggle);
    expect(await screen.findByText(/reservas abiertas\. atiéndelas o cancélalas/i, undefined, SLOW)).toBeInTheDocument();
    expect(db.bookings.sellsServicesDeclared).toBeNull();
  });

  it('sin reservas abiertas se puede apagar y volver a encender', async () => {
    db.bookings.bookings = [];
    renderWithClient(<ServicesSection canEdit />);
    const toggle = await screen.findByRole('switch', { name: /vendo servicios con cita/i }, SLOW);

    fireEvent.click(toggle);
    await waitFor(() => expect(db.bookings.sellsServicesDeclared).toBe(false), SLOW);
    await waitFor(() => expect(screen.getByRole('switch', { name: /vendo servicios con cita/i })).not.toBeChecked(), SLOW);

    fireEvent.click(screen.getByRole('switch', { name: /vendo servicios con cita/i }));
    await waitFor(() => expect(db.bookings.sellsServicesDeclared).toBe(true), SLOW);
  });

  it('quien no puede editar ve el interruptor bloqueado', async () => {
    renderWithClient(<ServicesSection canEdit={false} />);
    expect(await screen.findByRole('switch', { name: /vendo servicios con cita/i }, SLOW)).toBeDisabled();
  });
});
