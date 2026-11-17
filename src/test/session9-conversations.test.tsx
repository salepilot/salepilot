import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProviders } from '@/app/providers';
import { EntitlementsProvider } from '@/shared/entitlements';
import {
  mapMessageDtoToViewModel,
  mapConversationDtoToViewModel,
  type MessageViewModel,
  type ConversationViewModel,
} from '@/features/conversations/api/mappers';
import { Composer } from '@/features/conversations/components/Composer';
import { MessageBubble } from '@/features/conversations/components/MessageBubble';
import { DaySeparator } from '@/features/conversations/components/DaySeparator';
import { DeliveryStatus } from '@/features/conversations/components/DeliveryStatus';
import { HandoffBanner } from '@/features/conversations/components/HandoffBanner';
import { ChatActionRail } from '@/features/conversations/components/ChatActionRail';
import { Window24hNotice } from '@/features/conversations/components/Window24hNotice';
import { QuickReplies } from '@/features/conversations/components/QuickReplies';
import { ConversationListItem } from '@/features/conversations/components/ConversationListItem';
import { CallbackRequestDialog } from '@/features/conversations/components/CallbackRequestDialog';
import { Conversations } from '@/features/conversations/pages/Conversations';
import { ConversationDetail } from '@/features/conversations/pages/ConversationDetail';

describe('Feature: Conversations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Mappers', () => {
    it('maps a Message DTO to the ViewModel (content, author, delivery status)', () => {
      const vm = mapMessageDtoToViewModel({
        id: 'msg-1',
        conversationId: 'conv-1',
        direction: 'outbound',
        author: 'agent',
        type: 'text',
        content: '¿Tienen disponibilidad?',
        deliveryStatus: 'delivered',
        createdAt: '2026-10-25T10:00:00Z',
      });
      expect(vm.text).toBe('¿Tienen disponibilidad?');
      expect(vm.author).toBe('agent');
      expect(vm.status).toBe('delivered');
      expect(vm.createdAt).toBeInstanceOf(Date);
    });

    it('maps pending delivery to sending and no status to null', () => {
      const base = { id: 'm', conversationId: 'c', direction: 'outbound' as const, author: 'agent' as const, type: 'text' as const, content: 'x', createdAt: '2026-10-25T10:00:00Z' };
      expect(mapMessageDtoToViewModel({ ...base, deliveryStatus: 'pending' }).status).toBe('sending');
      expect(mapMessageDtoToViewModel(base).status).toBeNull();
    });

    it('maps a Conversation DTO keeping the contract status and server window', () => {
      const vm = mapConversationDtoToViewModel({
        id: 'conv-1',
        contactId: 'ct-1',
        contactName: 'Laura Ospina',
        contactPhone: '+573001234567',
        channel: 'whatsapp',
        status: 'waiting_agent',
        unreadCount: 2,
        lastMessageAt: '2026-10-25T11:00:00Z',
        lastMessagePreview: 'Hola',
        lastMessageDirection: 'inbound',
        handoffReason: 'complaint',
        handoffDeferred: false,
        callbackAvailable: false,
        callbackRequestedAt: null,
        callbackPreferredAt: null,
        whatsappWindowEndsAt: '2026-10-26T11:00:00Z',
        tags: ['VIP'],
      });
      expect(vm.status).toBe('waiting_agent');
      expect(vm.assigneeId).toBeNull();
      expect(vm.handoffReason).toBe('complaint');
      expect(vm.handoffDeferred).toBe(false);
      expect(vm.callbackAvailable).toBe(false);
      expect(vm.whatsappWindowEndsAt?.toISOString()).toBe('2026-10-26T11:00:00.000Z');
      expect(vm.tags).toEqual(['VIP']);
    });
  });

  const makeConversation = (patch: Partial<ConversationViewModel> = {}): ConversationViewModel => ({
    id: 'conv-1',
    contactId: 'ct-1',
    contactName: 'Cliente Demo',
    contactPhone: '+573000000000',
    channel: 'whatsapp',
    status: 'waiting_agent',
    assigneeId: null,
    unreadCount: 0,
    lastMessagePreview: '',
    lastMessageDirection: 'inbound',
    lastMessageAt: new Date('2026-10-26T10:00:00Z'),
    handoffReason: null,
    handoffDeferred: false,
    callbackAvailable: false,
    callbackRequestedAt: null,
    callbackPreferredAt: null,
    whatsappWindowEndsAt: null,
    responseDueAt: null,
    tags: [],
    ...patch,
  });

  const makeMessage = (patch: Partial<MessageViewModel>): MessageViewModel => ({
    id: 'msg-1',
    conversationId: 'conv-1',
    author: 'customer',
    type: 'text',
    text: '',
    mediaUrl: null,
    sources: [],
    confidence: null,
    status: null,
    createdAt: new Date('2026-10-26T14:30:00Z'),
    ...patch,
  });

  describe('Components', () => {
    it('renders MessageBubble correctly for customer and agent messages', () => {
      const { rerender } = render(<MessageBubble message={makeMessage({ text: 'Hola, tengo una pregunta sobre mi pedido.' })} />);
      expect(screen.getByText('Hola, tengo una pregunta sobre mi pedido.')).toBeInTheDocument();

      rerender(<MessageBubble message={makeMessage({ id: 'msg-2', author: 'agent', status: 'delivered', text: '¡Con gusto te ayudo! Dame tu número de guía.' })} />);
      expect(screen.getByText('¡Con gusto te ayudo! Dame tu número de guía.')).toBeInTheDocument();
      expect(screen.getByText('Entregado')).toBeInTheDocument();
    });

    it('lets the agent retry a failed message', () => {
      const onRetry = vi.fn();
      render(<MessageBubble message={makeMessage({ author: 'agent', status: 'failed', text: 'x' })} onRetry={onRetry} />);
      fireEvent.click(screen.getByRole('button', { name: /reintentar el envío/i }));
      expect(onRetry).toHaveBeenCalled();
    });

    it('renders Composer and handles input, submission, and quick reply selection', () => {
      const handleSend = vi.fn();
      render(<Composer onSend={handleSend} />);

      const textarea = screen.getByRole('textbox');
      expect(textarea).toBeInTheDocument();

      fireEvent.change(textarea, { target: { value: 'Mensaje de prueba' } });
      const sendBtn = screen.getByRole('button', { name: /enviar/i });
      fireEvent.click(sendBtn);

      expect(handleSend).toHaveBeenCalledWith('Mensaje de prueba');
      expect(textarea).toHaveValue('');

      const quickRepliesBtn = screen.getByLabelText(/respuestas rápidas/i);
      fireEvent.click(quickRepliesBtn);

      const quickReplyOption = screen.getByText(/¡hola! ¿en qué puedo ayudarte hoy\?/i);
      fireEvent.click(quickReplyOption);

      expect(textarea).toHaveValue('¡Hola! ¿En qué puedo ayudarte hoy?');
    });

    it('renders DaySeparator and DeliveryStatus', () => {
      render(
        <div>
          <DaySeparator date={new Date()} />
          <DeliveryStatus status="delivered" />
        </div>
      );

      expect(screen.getByText(/ahora|hoy|ayer/i)).toBeInTheDocument();
    });

    const mockSubscription = {
      plan: 'pro',
      isTrialActive: false,
      hasFeature: () => true,
    };

    const renderBanner = (
      conversation: ConversationViewModel,
      handlers: { onTake: () => void; onRequestCallback?: () => void } = { onTake: vi.fn() },
    ) =>
      render(
        <EntitlementsProvider
          user={{ id: 'usr-1', email: 'owner@salepilot.co', fullName: 'Owner', role: 'owner', tenantId: 'ten_1' }}
          isAuthenticated={true}
          subscription={mockSubscription}
        >
          <HandoffBanner conversation={conversation} {...handlers} isTaking={false} />
        </EntitlementsProvider>,
      );

    it('offers to take a waiting conversation and shows the server reason', () => {
      const onTake = vi.fn();
      renderBanner(makeConversation({ handoffReason: 'complaint' }), { onTake });
      expect(screen.getByText(/el cliente expresó una queja/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /tomar conversación/i }));
      expect(onTake).toHaveBeenCalled();
    });

    it('marks a deferred handoff in the conversation card', () => {
      render(
        <MemoryRouter>
          <ConversationListItem conversation={makeConversation({ status: 'bot_active', handoffDeferred: true })} to="/conversations/conv-1" />
        </MemoryRouter>,
      );
      expect(screen.getByText('Pendiente')).toBeInTheDocument();
    });

    it('shows a deferred handoff as pending for the team without losing the bot status', () => {
      const onTake = vi.fn();
      renderBanner(makeConversation({ status: 'bot_active', handoffDeferred: true, handoffReason: 'customer_request' }), { onTake });
      expect(screen.getByText(/traspaso pendiente para el equipo/i)).toBeInTheDocument();
      expect(screen.getByText(/el equipo la retomará al abrir/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /tomar conversación/i }));
      expect(onTake).toHaveBeenCalled();
    });

    it('offers a callback when the deferred handoff allows it', () => {
      const onRequestCallback = vi.fn();
      renderBanner(
        makeConversation({ status: 'bot_active', handoffDeferred: true, callbackAvailable: true }),
        { onTake: vi.fn(), onRequestCallback },
      );
      fireEvent.click(screen.getByRole('button', { name: /agendar devolución de llamada/i }));
      expect(onRequestCallback).toHaveBeenCalled();
    });

    it('agenda la devolución de llamada desde el diálogo', async () => {
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
      render(
        <QueryClientProvider client={queryClient}>
          <CallbackRequestDialog conversationId="conv_1004" isOpen onClose={vi.fn()} />
        </QueryClientProvider>,
      );

      fireEvent.change(screen.getByLabelText(/fecha y hora preferida/i), { target: { value: '2026-11-02T10:00' } });
      fireEvent.change(screen.getByLabelText(/nota para el equipo/i), { target: { value: 'Llamar después de las 10.' } });
      fireEvent.click(screen.getByRole('button', { name: /agendar llamada/i }));

      expect(await screen.findByText(/devolución de llamada agendada/i)).toBeInTheDocument();
    });

    it('shows a status line without release or close for the person who took it', () => {
      renderBanner(makeConversation({ status: 'agent_active', assigneeId: 'usr-1' }));
      expect(screen.getByText(/atendiendo esta conversación/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /devolver al bot/i })).toBeNull();
    });

    it('puts release and close in the icon rail with the link to the real contact', () => {
      const onRelease = vi.fn();
      const onClose = vi.fn();
      render(
        <MemoryRouter>
          <ChatActionRail
            listHref="/conversations"
            previousHref={null}
            nextHref="/conversations/conv_2"
            showNeighbors
            contactHref="/contacts/con_1"
            canRelease
            canClose
            onRelease={onRelease}
            onClose={onClose}
            isReleasing={false}
            isClosing={false}
          />
        </MemoryRouter>,
      );
      expect(screen.getByRole('link', { name: 'Ver contacto' })).toHaveAttribute('href', '/contacts/con_1');
      expect(screen.getByRole('link', { name: 'Conversación siguiente' })).toHaveAttribute('href', '/conversations/conv_2');
      expect(screen.getByRole('button', { name: 'Conversación anterior' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Devolver al bot' }));
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar conversación' }));
      expect(onRelease).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });

    it('hides release and close in the rail when the conversation is not mine', () => {
      render(
        <MemoryRouter>
          <ChatActionRail
            listHref="/conversations"
            previousHref={null}
            nextHref={null}
            showNeighbors={false}
            contactHref="/contacts/con_1"
            canRelease={false}
            canClose={false}
            onRelease={vi.fn()}
            onClose={vi.fn()}
            isReleasing={false}
            isClosing={false}
          />
        </MemoryRouter>,
      );
      expect(screen.queryByRole('button', { name: 'Devolver al bot' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Cerrar conversación' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Conversación siguiente' })).toBeNull();
    });

    it('does not offer actions when another person has the conversation', () => {
      renderBanner(makeConversation({ status: 'agent_active', assigneeId: 'usr-9' }));
      expect(screen.getByText(/atendida por otra persona/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /devolver al bot/i })).toBeNull();
      expect(screen.queryByRole('button', { name: /tomar conversación/i })).toBeNull();
    });

    it('renders Window24hNotice without an invented template action', () => {
      render(<Window24hNotice />);
      expect(screen.getByText(/ventana de 24h vencida/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /usar plantilla/i })).toBeNull();
    });

    it('renders ConversationListItem with the server preview and unread count', () => {
      render(
        <MemoryRouter>
          <ConversationListItem
            conversation={makeConversation({ contactName: 'Mariana Duque', status: 'bot_active', unreadCount: 3, lastMessagePreview: '¿Tienen talla L?' })}
            to="/conversations/conv_1000"
          />
        </MemoryRouter>,
      );
      expect(screen.getByText('Mariana Duque')).toBeInTheDocument();
      expect(screen.getByText('¿Tienen talla L?')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Abrir la conversación con Mariana Duque, 3 sin leer' })).toBeInTheDocument();
      expect(screen.getByText('Bot')).toBeInTheDocument();
    });

    it('does not promise prices or plans in quick replies', () => {
      render(<QuickReplies onSelect={vi.fn()} onClose={vi.fn()} />);
      expect(screen.queryByText(/\$\s?\d/)).toBeNull();
      expect(screen.queryByText(/planes/i)).toBeNull();
    });
  });

  describe('Pages: Conversations', () => {
    it('opens the chat without side panel and never writes the chat to browser storage', async () => {
      localStorage.clear();

      render(
        <AppProviders>
          <MemoryRouter initialEntries={['/admin/conversations/conv_1000']}>
            <Routes>
              <Route path="/admin/conversations/:id" element={<ConversationDetail />} />
            </Routes>
          </MemoryRouter>
        </AppProviders>,
      );

      expect(await screen.findByRole('link', { name: 'Ver contacto' })).toBeInTheDocument();
      expect(screen.queryByRole('complementary')).toBeNull();
      expect(Object.keys(localStorage).some((key) => key.includes('conversation'))).toBe(false);
    });

    it('renders conversations page with list and handles selection', async () => {
      render(
        <AppProviders>
          <MemoryRouter initialEntries={['/admin/conversations']}>
            <Routes>
              <Route path="/admin/conversations" element={<Conversations />} />
              <Route path="/admin/conversations/:id" element={<ConversationDetail />} />
            </Routes>
          </MemoryRouter>
        </AppProviders>
      );

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/buscar por cliente/i)).toBeInTheDocument();
      });
    });
  });
});
