import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { axe } from 'jest-axe';
import { Outlet, RouterProvider, createMemoryRouter, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import type { components } from '@/shared/api';
import { ToastProvider } from '@/shared/ui';
import { Conversations } from '@/features/conversations/pages/Conversations';
import { ConversationDetail } from '@/features/conversations/pages/ConversationDetail';
import { NewLeadPage } from '@/features/conversations/pages/NewLeadPage';
import type { UserRole } from '@/shared/permissions';

const rbac = vi.hoisted(() => ({ role: 'owner' as UserRole, seeFullPii: true }));

vi.mock('@/shared/entitlements', () => ({
  useRBAC: () => ({
    user: { id: 'usr_12345', email: 'carlos.mendoza@ejemplo.co', fullName: 'Carlos Mendoza', role: rbac.role, tenantId: 'ten_1' },
    checkPermission: (permission: string) => ({ allowed: permission === 'see_full_pii' ? rbac.seeFullPii : true }),
  }),
  useFeature: () => ({ allowed: true }),
}));

vi.mock('@/shared/realtime/hooks', () => ({ useRealtimeSync: () => undefined }));

type Message = components['schemas']['Message'];

/** jsdom no tiene ancho de escritorio: este stub hace que todas las consultas `min-width` coincidan. */
const stubDesktop = () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }));
};

const LocationProbe = () => {
  const location = useLocation();
  return <span data-testid="location-search">{location.search}</span>;
};

const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <ToastProvider>
        {/* El formulario de alta usa la guarda de cambios, que exige un enrutador de datos. */}
        <RouterProvider
          router={createMemoryRouter(
            [
              {
                element: (
                  <>
                    <LocationProbe />
                    <Outlet />
                  </>
                ),
                children: [
                  { path: '/conversations', element: <Conversations /> },
                  { path: '/conversations/new', element: <NewLeadPage /> },
                  { path: '/conversations/:id', element: <ConversationDetail /> },
                ],
              },
            ],
            { initialEntries: [path] },
          )}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );

// conv_1000 bot_active con ventana vencida; conv_1001 esperando asesor; conv_1002 mía; conv_1003 cerrada.
const WAITING = 'conv_1001';
const MINE = 'conv_1002';
const CLOSED = 'conv_1003';
const EXPIRED_WINDOW = 'conv_1000';

describe('Feature: Conversaciones', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    rbac.role = 'owner';
    rbac.seeFullPii = true;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('bandeja', () => {
    it('lists conversations from the contract with the server preview and channel', async () => {
      renderAt('/conversations');
      expect(await screen.findByRole('heading', { level: 1, name: 'Conversaciones' })).toBeInTheDocument();
      expect((await screen.findAllByText(/está recomendado desde los 3 años/i)).length).toBeGreaterThan(0);
      expect(screen.getAllByText('WhatsApp').length).toBeGreaterThan(0);
      fireEvent.click(await screen.findByRole('button', { name: /ver más/i }));
      await waitFor(() => expect(screen.getAllByRole('link', { name: /abrir la conversación con/i }).length).toBeGreaterThan(20));
    });

    it('filters by the opaque contactId of «Ir al chat» and keeps the phone out of the search box', async () => {
      const target = db.conversations.find((conversation) => conversation.id === MINE);
      expect(target).toBeDefined();
      const sameContact = db.conversations.filter((conversation) => conversation.contactId === target?.contactId).length;
      renderAt(`/conversations?contactId=${target?.contactId}`);
      await waitFor(() => expect(screen.getByText(new RegExp(`mostrando ${sameContact} conversaci`, 'i'))).toBeInTheDocument());
      expect(screen.getByRole('searchbox', { name: /buscar conversaciones/i })).toHaveValue('');
    });

    it('filters by status through the URL', async () => {
      renderAt('/conversations?status=waiting_agent');
      await screen.findAllByRole('link', { name: /abrir la conversación con/i });
      await waitFor(() => expect(screen.getAllByText('Esperando').length).toBe(15));
    });

    it('filters by assignment and unanswered status and sorts the inbox', async () => {
      stubDesktop();
      renderAt('/conversations');
      await screen.findAllByRole('link', { name: /abrir la conversación con/i });

      const statusSelect = screen.getByRole('combobox', { name: 'Estado de la conversación' });
      expect(statusSelect).toHaveValue('all');
      const unrepliedCheckbox = screen.getByRole('checkbox', { name: 'Pendientes de respuesta' });
      expect(unrepliedCheckbox).not.toBeChecked();

      const views = screen.getByRole('group', { name: 'Vistas de conversaciones' });
      fireEvent.click(within(views).getByRole('button', { name: 'Mías' }));
      await waitFor(() => {
        expect(screen.getAllByRole('link', { name: /abrir la conversación con/i })).toHaveLength(15);
      });

      fireEvent.click(unrepliedCheckbox);
      await waitFor(() => {
        expect(screen.getAllByRole('link', { name: /abrir la conversación con/i })).toHaveLength(8);
      });

      fireEvent.click(within(views).getByRole('button', { name: 'Sin asignar' }));
      const unsentUnassigned = db.conversations
        .filter((conversation) => !conversation.assigneeId && conversation.lastMessageDirection === 'inbound')
        .sort((a, b) => new Date(a.lastMessageAt).getTime() - new Date(b.lastMessageAt).getTime());
      const sortSelect = screen.getByRole('combobox', { name: 'Ordenar por' });
      fireEvent.change(sortSelect, { target: { value: 'oldest' } });

      await waitFor(() => {
        const firstConversation = screen.getAllByRole('link', { name: /abrir la conversación con/i })[0];
        expect(firstConversation).toHaveAccessibleName(`Abrir la conversación con ${unsentUnassigned[0]?.contactName}`);
      });

      fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
      await waitFor(() => {
        expect(statusSelect).toHaveValue('all');
        expect(screen.getByRole('checkbox', { name: 'Pendientes de respuesta' })).not.toBeChecked();
        expect(screen.getByRole('combobox', { name: 'Ordenar por' })).toHaveValue('newest');
        expect(within(views).getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'true');
      });
    });

    it('permite elegir entre tabla y tarjetas y conserva la elección en la dirección', async () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('80rem'),
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }));
      renderAt('/conversations');

      expect(await screen.findByRole('table')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Vista de tarjetas' }));

      await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());
      expect(screen.getByTestId('location-search')).toHaveTextContent('layout=cards');
      expect(screen.getAllByRole('link', { name: /abrir la conversación con/i }).length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole('button', { name: 'Vista de tabla' }));
      expect(await screen.findByRole('table')).toBeInTheDocument();
      expect(screen.getByTestId('location-search')).not.toHaveTextContent('layout=cards');
    });

    it('desde lg muestra los filtros en la tarjeta, sin paneles ocultos', async () => {
      stubDesktop();
      renderAt('/conversations');

      expect(await screen.findByRole('combobox', { name: 'Estado de la conversación' })).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'Pendientes de respuesta' })).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Ordenar por' })).toBeInTheDocument();
      expect(screen.getByRole('group', { name: 'Vistas de conversaciones' })).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: 'Filtros de conversaciones' })).not.toBeInTheDocument();
    });

    it('por debajo de lg deja la búsqueda a la vista y mueve los filtros a una hoja con chips quitables', async () => {
      renderAt('/conversations');
      await screen.findAllByRole('link', { name: /abrir la conversación con/i });

      expect(screen.getByRole('searchbox', { name: /buscar/i })).toBeInTheDocument();
      expect(screen.queryByRole('combobox', { name: 'Estado de la conversación' })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Filtros de conversaciones' }));
      const sheet = await screen.findByRole('dialog', { name: 'Filtros de conversaciones' });
      fireEvent.change(within(sheet).getByRole('combobox', { name: 'Estado de la conversación' }), {
        target: { value: 'waiting_agent' },
      });
      await waitFor(() => expect(screen.getByTestId('location-search')).toHaveTextContent('status=waiting_agent'));
      expect(screen.getByRole('button', { name: 'Filtros de conversaciones (1 activos)' })).toBeInTheDocument();

      fireEvent.click(within(sheet).getByRole('button', { name: 'Ver resultados' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filtros de conversaciones' })).not.toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: 'Quitar filtro: Esperando asesor' }));
      await waitFor(() => expect(screen.getByTestId('location-search')).not.toHaveTextContent('status='));
      expect(screen.queryByRole('button', { name: /Quitar filtro/ })).not.toBeInTheDocument();
    });

    it('shows the unread count in the accessible name of the conversation', async () => {
      renderAt('/conversations');
      expect(
        await screen.findByRole('link', { name: /abrir la conversación con laura gómez, 1 sin leer/i }),
      ).toBeInTheDocument();
    });

    it('offers to create a lead when the inbox is empty', async () => {
      server.use(http.get('/api/v1/conversations', () => HttpResponse.json({ items: [], nextCursor: null })));
      renderAt('/conversations');

      expect(await screen.findByRole('heading', { level: 2, name: /sin conversaciones/i })).toBeInTheDocument();
      fireEvent.click(screen.getAllByRole('button', { name: /nuevo lead/i }).at(-1)!);
      expect(await screen.findByRole('heading', { level: 1, name: 'Registrar contacto' })).toBeInTheDocument();
    });

    it('offers to clear the filters when the search returns nothing', async () => {
      server.use(http.get('/api/v1/conversations', () => HttpResponse.json({ items: [], nextCursor: null })));
      renderAt('/conversations?q=zzz');

      expect(await screen.findByRole('heading', { level: 2, name: /sin resultados/i })).toBeInTheDocument();
      // La tarjeta de filtros y el estado vacío ofrecen la misma limpieza.
      fireEvent.click(screen.getAllByRole('button', { name: /limpiar filtros/i })[0] as HTMLElement);
      await waitFor(() => {
        expect(screen.getByTestId('location-search')).not.toHaveTextContent('q=zzz');
      });
    });

    it('shows the error with request id and retries', async () => {
      server.use(
        http.get('/api/v1/conversations', () => HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_conv_1' }, { status: 500 })),
      );
      renderAt('/conversations');
      expect(await screen.findByText(/req_conv_1/)).toBeInTheDocument();
      server.resetHandlers();
      fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
      expect((await screen.findAllByRole('link', { name: /abrir la conversación con/i })).length).toBeGreaterThan(0);
    });

    it('hides the new contact button for a viewer', async () => {
      rbac.role = 'viewer';
      renderAt('/conversations');
      await screen.findAllByRole('link', { name: /abrir la conversación con/i });
      expect(screen.queryByRole('link', { name: /nuevo lead/i })).toBeNull();
    });
  });

  describe('conversación', () => {
    it('lets an owner assign and unassign a conversation', async () => {
      renderAt(`/conversations/${MINE}`);
      const assignment = await screen.findByRole('combobox', { name: 'Asignar a' });
      // Los asesores se piden al cargar el detalle: el selector sigue deshabilitado hasta que llegan.
      await waitFor(() => expect(assignment).toBeEnabled());

      fireEvent.change(assignment, { target: { value: 'usr_12348' } });
      await waitFor(() => {
        expect(db.conversations.find((conversation) => conversation.id === MINE)?.assigneeId).toBe('usr_12348');
      });

      // Al asignar, el banner cambia de rama y el <select> se vuelve a montar: se busca de nuevo.
      fireEvent.change(await screen.findByRole('combobox', { name: 'Asignar a' }), { target: { value: '' } });
      await waitFor(() => {
        const conversation = db.conversations.find((item) => item.id === MINE);
        expect(conversation?.assigneeId).toBeNull();
        expect(conversation?.status).toBe('waiting_agent');
      });
    });

    it('takes a waiting conversation, enables the composer and sends a message', async () => {
      renderAt(`/conversations/${WAITING}`);
      expect(await screen.findByText(/el bot requiere intervención/i)).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: /escribir mensaje/i })).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: /tomar conversación/i }));
      await waitFor(() => expect(db.conversations.find((c) => c.id === WAITING)?.assigneeId).toBe('usr_12345'));
      const composer = screen.getByRole('textbox', { name: /escribir mensaje/i });
      await waitFor(() => expect(composer).not.toBeDisabled());

      fireEvent.change(composer, { target: { value: 'Con gusto te ayudo' } });
      fireEvent.click(screen.getByRole('button', { name: /^enviar$/i }));
      await waitFor(() => expect(db.conversationMessages[WAITING]?.at(-1)?.content).toBe('Con gusto te ayudo'));
      await waitFor(() => expect(within(screen.getByRole('log')).getByText('Con gusto te ayudo')).toBeInTheDocument());
      expect(db.conversations.find((c) => c.id === WAITING)?.lastMessagePreview).toBe('Con gusto te ayudo');
    });

    it('releases a conversation back to the bot', async () => {
      renderAt(`/conversations/${MINE}`);
      fireEvent.click(await screen.findByRole('button', { name: /devolver al bot/i }));
      await waitFor(() => expect(db.conversations.find((c) => c.id === MINE)?.status).toBe('bot_active'));
    });

    it('asks for confirmation in a dialog before closing', async () => {
      renderAt(`/conversations/${MINE}`);
      fireEvent.click(await screen.findByRole('button', { name: 'Cerrar conversación' }));
      const dialog = await screen.findByRole('dialog');
      expect(db.conversations.find((c) => c.id === MINE)?.status).toBe('agent_active');
      fireEvent.click(within(dialog).getByRole('button', { name: /^cerrar$/i }));
      await waitFor(() => expect(db.conversations.find((c) => c.id === MINE)?.status).toBe('closed'));
      expect(await screen.findByText(/esta conversación fue cerrada/i)).toBeInTheDocument();
    });

    it('shows no composer on a closed conversation', async () => {
      renderAt(`/conversations/${CLOSED}`);
      expect(await screen.findByText(/esta conversación fue cerrada/i)).toBeInTheDocument();
      expect(screen.queryByRole('textbox', { name: /escribir mensaje/i })).toBeNull();
    });

    it('uses the window sent by the server to block replies on WhatsApp', async () => {
      renderAt(`/conversations/${EXPIRED_WINDOW}`);
      expect(await screen.findByText(/ventana de 24h vencida/i)).toBeInTheDocument();
      expect(screen.queryByRole('textbox', { name: /escribir mensaje/i })).toBeNull();
    });

    it('does not carry a message draft to another conversation', async () => {
      renderAt(`/conversations/${MINE}`);
      const composer = await screen.findByRole('textbox', { name: /escribir mensaje/i });
      fireEvent.change(composer, { target: { value: 'Borrador que no debe viajar' } });
      expect(composer).toHaveValue('Borrador que no debe viajar');

      const firstHeading = screen.getByRole('heading', { level: 1 }).textContent;
      fireEvent.click(screen.getByRole('link', { name: 'Conversación siguiente' }));

      await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(firstHeading));
      expect(screen.queryByDisplayValue('Borrador que no debe viajar')).toBeNull();
    });

    it('keeps the phone masked when the role cannot see full personal data', async () => {
      rbac.seeFullPii = false;
      renderAt(`/conversations/${MINE}`);

      expect((await screen.findAllByText('+573 **** **02')).length).toBeGreaterThan(0);
      expect(screen.queryByRole('button', { name: /mostrar dato/i })).toBeNull();
      expect(screen.queryByText('+573001000002')).toBeNull();
    });

    it('marks a failed message and resends it without duplicating', async () => {
      server.use(
        http.post('/api/v1/conversations/:id/messages', () => HttpResponse.json({ code: 'server_error', message: 'falló', requestId: 'req_msg_1' }, { status: 500 }), { once: true }),
      );
      renderAt(`/conversations/${MINE}`);
      const composer = await screen.findByRole('textbox', { name: /escribir mensaje/i });
      fireEvent.change(composer, { target: { value: 'Mensaje con falla' } });
      fireEvent.click(screen.getByRole('button', { name: /^enviar$/i }));

      fireEvent.click(await screen.findByRole('button', { name: /reintentar el envío/i }));
      await waitFor(() => expect(db.conversationMessages[MINE]?.at(-1)?.content).toBe('Mensaje con falla'));
      await waitFor(() => expect(screen.getAllByText('Mensaje con falla')).toHaveLength(1));
      expect(screen.queryByRole('button', { name: /reintentar el envío/i })).toBeNull();
    });

    it('shows messages oldest to newest and loads earlier ones on request', async () => {
      const many: Message[] = Array.from({ length: 40 }, (_, index) => ({
        id: `m_${index}`,
        conversationId: MINE,
        direction: 'inbound',
        author: 'customer',
        type: 'text',
        content: `Mensaje ${index}`,
        deliveryStatus: null,
        createdAt: new Date(Date.now() - (40 - index) * 60000).toISOString(),
      }));
      db.conversationMessages[MINE] = many;
      renderAt(`/conversations/${MINE}`);

      await screen.findByText('Mensaje 39');
      expect(screen.queryByText('Mensaje 0')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /ver mensajes anteriores/i }));
      await screen.findByText('Mensaje 0');

      const log = screen.getByRole('log');
      const order = within(log).getAllByText(/^Mensaje \d+$/).map((node) => Number(node.textContent?.replace('Mensaje ', '')));
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(order).toHaveLength(40);
    });

    it('links the icon rail to the real contact detail instead of a side panel', async () => {
      renderAt(`/conversations/${MINE}`);
      const link = await screen.findByRole('link', { name: 'Ver contacto' });
      expect(link.getAttribute('href')).toMatch(/^\/contacts\/con_/);
      expect(screen.queryByRole('complementary')).toBeNull();
      expect(screen.getByRole('navigation', { name: 'Acciones de la conversación' })).toBeInTheDocument();
    });

    it('keeps the list filters in the links of the inbox and of the neighbours', async () => {
      renderAt('/conversations?status=waiting_agent');
      const rows = await screen.findAllByRole('link', { name: /abrir la conversación con/i });
      expect(rows[0]?.getAttribute('href')).toMatch(/^\/conversations\/conv_\d+\?status=waiting_agent$/);
    });

    it('focuses the title, sets the document title and walks the filtered list with previous and next', async () => {
      renderAt(`/conversations/${WAITING}?status=waiting_agent`);
      const heading = await screen.findByRole('heading', { level: 1 });
      await waitFor(() => expect(heading).toHaveFocus());
      expect(document.title).toBe(`${heading.textContent} · Conversaciones · SalePilot`);

      const next = await screen.findByRole('link', { name: 'Conversación siguiente' });
      expect(next.getAttribute('href')).toMatch(/^\/conversations\/conv_\d+\?status=waiting_agent$/);
    });

    it('goes back to the filtered list even after walking the neighbours, not to the previous chat', async () => {
      renderAt(`/conversations/${WAITING}?status=waiting_agent`);
      const back = await screen.findByRole('link', { name: 'Volver a la lista de conversaciones' });
      expect(back).toHaveAttribute('href', '/conversations?status=waiting_agent');

      const firstHeading = (await screen.findByRole('heading', { level: 1 })).textContent;
      fireEvent.click(await screen.findByRole('link', { name: 'Conversación siguiente' }));
      await waitFor(() => {
        const heading = screen.getByRole('heading', { level: 1 });
        expect(heading.textContent).not.toBe(firstHeading);
      });
      expect(screen.getByRole('link', { name: 'Volver a la lista de conversaciones' })).toHaveAttribute('href', '/conversations?status=waiting_agent');

      fireEvent.click(screen.getByRole('link', { name: 'Volver a la lista de conversaciones' }));
      expect(await screen.findByRole('heading', { level: 1, name: 'Conversaciones' })).toBeInTheDocument();
    });

    it('opens the new contact form as a focused page and not as a dialog', async () => {
      renderAt('/conversations/new');
      expect(await screen.findByRole('heading', { level: 1, name: 'Registrar contacto' })).toHaveFocus();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('shows not found with a way back for an unknown conversation', async () => {
      renderAt('/conversations/conv_nope');
      expect(await screen.findByRole('heading', { level: 1, name: /no encontramos esta conversación/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /volver a la lista/i })).toBeInTheDocument();
    });

    it('has no detectable accessibility violations in the chat', async () => {
      const { container } = renderAt(`/conversations/${MINE}`);
      await screen.findByRole('textbox', { name: /escribir mensaje/i });
      const results = await axe(container);
      expect(results.violations).toEqual([]);
      // Nada de bloques dentro de párrafos: rompe el HTML y provoca errores de hidratación.
      expect(container.querySelector('p div')).toBeNull();
    });
  });

  describe('registrar contacto (POST /contacts)', () => {
    const openPage = async () => {
      renderAt('/conversations/new');
      await screen.findByRole('heading', { level: 1, name: 'Registrar contacto' });
    };

    it('validates name and phone before calling the server', async () => {
      await openPage();
      fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'A' } });
      fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: '123' } });
      fireEvent.click(screen.getByRole('button', { name: /registrar contacto/i }));
      expect(await screen.findByText(/escribe el nombre completo/i)).toBeInTheDocument();
      expect(screen.getByText(/escribe un teléfono válido/i)).toBeInTheDocument();
    });

    it('creates the contact on the server and opens the inbox filtered by its opaque id, not its phone', async () => {
      await openPage();
      fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'Lucía Prado' } });
      fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: '+57 300 777 1122' } });
      fireEvent.click(screen.getByRole('button', { name: /registrar contacto/i }));

      await waitFor(() => expect(db.contacts.some((c) => c.fullName === 'Lucía Prado' && c.phone === '+573007771122')).toBe(true));
      expect(await screen.findByText(/contacto registrado/i)).toBeInTheDocument();
      // La dirección lleva el id del contacto; el teléfono no queda en el buscador ni en la URL.
      await waitFor(() => expect(screen.getByTestId('location-search').textContent).toMatch(/^\?contactId=con_\d+$/));
      expect(screen.getByTestId('location-search').textContent).not.toMatch(/573007771122|Luc/);
      expect(screen.getByRole('searchbox', { name: /buscar conversaciones/i })).toHaveValue('');
    });

    it('explains a duplicated phone and stays on the form', async () => {
      await openPage();
      fireEvent.change(screen.getByLabelText(/nombre completo/i), { target: { value: 'Otra Persona' } });
      fireEvent.change(screen.getByLabelText(/^teléfono/i), { target: { value: db.contacts[0]?.phone ?? '' } });
      fireEvent.click(screen.getByRole('button', { name: /registrar contacto/i }));
      expect(await screen.findByText(/ya existe un contacto con ese teléfono/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1, name: 'Registrar contacto' })).toBeInTheDocument();
    });

    it('blocks a viewer from registering contacts', async () => {
      rbac.role = 'viewer';
      renderAt('/conversations/new');
      expect(await screen.findByRole('heading', { level: 1, name: /no puedes registrar contactos/i })).toBeInTheDocument();
    });
  });
});
