import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TestDataRouter } from './TestDataRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { HelpPage } from '@/app/pages/Help';
import { ForbiddenPage } from '@/app/pages/ForbiddenPage';
import { NotFoundPage } from '@/app/pages/NotFoundPage';
import { ErrorBoundary } from '@/app/errors/ErrorBoundary';
import { TagListField } from '@/features/bot/components/TagListField';
import { db } from '@/mocks/db';
import { renderBotEditor, seedBotConfig, stubViewport } from './botEditorHarness';
import { SimulatorHarness } from './botSimulatorHarness';
import { toFormValues } from '@/features/bot/model/formValues';
import type { BotConfigViewModel } from '@/features/bot/api/mappers';
import { useRealtimeSync } from '@/shared/realtime/hooks';

type Handler = (message: { event: string; data: unknown; timestamp: string }) => void;
const realtime = vi.hoisted(() => {
  const handlers: Record<string, Handler | undefined> = {};
  return { handlers };
});

vi.mock('@/shared/realtime/RealtimeContext', () => ({
  useRealtime: () => ({
    status: 'connected',
    client: {
      subscribe: (type: string, handler: (message: { event: string; data: unknown; timestamp: string }) => void) => {
        realtime.handlers[type] = handler;
        return () => undefined;
      },
    },
  }),
}));

const config: BotConfigViewModel = {
  id: 'bot_1',
  version: 1,
  botName: 'Asistente',
  tone: 'cercano',
  language: 'es-CO',
  welcomeMessage: 'Hola, bienvenido',
  shippingPolicy: '',
  returnPolicy: '',
  outsideHoursMessage: '',
  businessHours: { enabled: false, timezone: 'America/Bogota', schedule: [], exceptions: [] },
  autoHandoffEnabled: true,
  maxUnansweredMessages: 2,
  handoffTriggers: ['asesor'],
  handoffMessage: 'Te paso con una persona',
  handoffHours: { enabled: false, timezone: 'America/Bogota', schedule: [], exceptions: [], channels: [] },
  outsideHandoffMessage: '',
  callbackEnabled: false,
  defaultFallbackMessage: 'No entendí tu mensaje.',
  quickReplies: [],
  whatsappTemplates: [],
  forbiddenTopics: ['política'],
  maxDiscountPercentage: 0,
  updatedAt: new Date('2026-10-20T00:00:00Z'),
};

const withClient = (client: QueryClient) => ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>
    <TestDataRouter>{children}</TestDataRouter>
  </QueryClientProvider>
);

describe('Páginas de apoyo', () => {
  it('Help renders the help center with real sections and no invented integrations', () => {
    render(<MemoryRouter><HelpPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: /centro de ayuda/i })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /ir a la sección/i }).length).toBeGreaterThan(0);
    expect(screen.queryByText(/odoo/i)).toBeNull();
  });

  it('Forbidden shows no invented request id and names the required roles in Spanish', () => {
    render(<MemoryRouter><ForbiddenPage requiredRoles={['owner', 'admin']} userRole="agent" /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: /acceso restringido/i })).toBeInTheDocument();
    expect(screen.getByText(/propietario o administrador/i)).toBeInTheDocument();
    expect(screen.queryByText(/ID de solicitud/i)).toBeNull();
  });

  it('Forbidden shows the request id only when the server sent one', () => {
    render(<MemoryRouter><ForbiddenPage requestId="req_403_x" /></MemoryRouter>);
    expect(screen.getByText(/req_403_x/)).toBeInTheDocument();
    expect(screen.getByText(/sin rol asignado/i)).toBeInTheDocument();
  });

  it('NotFound gives focus to its heading and links home', () => {
    render(<MemoryRouter><NotFoundPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: /página no encontrada/i })).toHaveFocus();
    expect(screen.getByRole('link', { name: /ir al inicio/i })).toHaveAttribute('href', '/');
  });

  it('ErrorBoundary hides the technical message from the person', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Boom = () => {
      throw new Error('detalle técnico secreto');
    };
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent(/ocurrió un error inesperado/i);
    expect(screen.queryByText(/detalle técnico secreto/)).toBeNull();
    spy.mockRestore();
  });
});

describe('Formulario del bot', () => {
  const wrapper = withClient(new QueryClient({ defaultOptions: { mutations: { retry: false } } }));

  beforeEach(() => {
    db.reset();
    seedBotConfig(config);
    stubViewport(true);
  });

  it('is read only for roles that cannot edit (least privilege)', async () => {
    await renderBotEditor({ entry: '/bots/config?task=identity', role: 'viewer' });
    expect(screen.getByText(/solo lectura/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Asistente')).toBeDisabled();
    expect((screen.getByRole('button', { name: /guardar borrador/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('is editable for owner and admin only', async () => {
    const { unmount } = await renderBotEditor({ entry: '/bots/config?task=identity', role: 'admin' });
    expect(screen.getByDisplayValue('Asistente')).not.toBeDisabled();
    unmount();
    await renderBotEditor({ entry: '/bots/config?task=identity', role: 'agent' });
    expect(screen.getByDisplayValue('Asistente')).toBeDisabled();
  });

  it('shows Spanish validation messages from the catalog', async () => {
    await renderBotEditor({ entry: '/bots/config?task=identity' });
    fireEvent.change(screen.getByDisplayValue('Asistente'), { target: { value: 'A' } });
    fireEvent.click(await screen.findByRole('button', { name: /guardar borrador/i }));
    expect(await screen.findByText(/el nombre debe tener al menos 2 caracteres/i)).toBeInTheDocument();
  });

  it('TagListField adds lowercase words once and removes them with an accessible button', () => {
    const onChange = vi.fn();
    const { rerender } = render(<TagListField values={['asesor']} onChange={onChange} placeholder="Palabra" inputLabel="Palabras" />);
    const input = screen.getByLabelText('Palabras', { selector: 'input' });
    fireEvent.change(input, { target: { value: 'Asesor' } });
    fireEvent.click(screen.getByRole('button', { name: /agregar/i }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: 'Reclamo' } });
    fireEvent.click(screen.getByRole('button', { name: /agregar/i }));
    expect(onChange).toHaveBeenCalledWith(['asesor', 'reclamo']);
    fireEvent.click(screen.getByRole('button', { name: /quitar asesor/i }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    rerender(<TagListField values={['asesor']} onChange={onChange} placeholder="Palabra" inputLabel="Palabras" readOnly />);
    expect(screen.queryByRole('button', { name: /quitar/i })).toBeNull();
  });

  it('simulator never invents shipping or return policies', async () => {
    vi.useFakeTimers();
    render(<SimulatorHarness config={toFormValues(config)} />);
    fireEvent.change(screen.getByLabelText(/escribir mensaje/i), { target: { value: 'tienen envío?' } });
    fireEvent.click(screen.getByRole('button', { name: /^enviar$/i }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(screen.getByText(/aún no configuraste la política de envíos/i)).toBeInTheDocument();
    expect(screen.queryByText(/2-4 días|30 días/)).toBeNull();
    vi.useRealTimers();
  });
});

describe('Sincronización en tiempo real', () => {
  it('refreshes the real query roots when the server sends an event', () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    renderHook(() => useRealtimeSync(), { wrapper });

    act(() => realtime.handlers['conversation:message']?.({ event: 'conversation:message', data: {}, timestamp: '' }));
    expect(spy).toHaveBeenCalledWith({ queryKey: ['conversations'] });

    act(() => realtime.handlers['order:created']?.({ event: 'order:created', data: {}, timestamp: '' }));
    expect(spy).toHaveBeenCalledWith({ queryKey: ['orders'] });
    expect(spy).toHaveBeenCalledWith({ queryKey: ['dashboard'] });
  });
});
