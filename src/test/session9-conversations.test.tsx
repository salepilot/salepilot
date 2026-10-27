import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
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
import { Window24hNotice } from '@/features/conversations/components/Window24hNotice';
import { QuickReplies } from '@/features/conversations/components/QuickReplies';
import { ConversationListItem } from '@/features/conversations/components/ConversationListItem';
import { Conversations } from '@/features/conversations/pages/Conversations';

describe('Feature: Conversations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Mappers', () => {
    it('maps Message DTO correctly to ViewModel', () => {
      const dto = {
        id: 'msg-1',
        conversationId: 'conv-1',
        author: 'customer',
        senderName: 'Carlos Gómez',
        text: '¿Tienen disponibilidad?',
        createdAt: '2026-10-25T10:00:00Z',
        status: 'delivered' as const,
      };

      const vm = mapMessageDtoToViewModel(dto as any);
      expect(vm.id).toBe('msg-1');
      expect(vm.conversationId).toBe('conv-1');
      expect(vm.sender).toBe('customer');
      expect(vm.text).toBe('¿Tienen disponibilidad?');
      expect(vm.createdAt).toBeInstanceOf(Date);
      expect(vm.status).toBe('delivered');
    });

    it('maps Conversation DTO correctly to ViewModel with status and channel normalization', () => {
      const dto = {
        id: 'conv-1',
        contactId: 'ct-1',
        contactName: 'Laura Ospina',
        contactPhone: '+573001234567',
        channel: 'whatsapp' as const,
        status: 'open' as const,
        createdAt: '2026-10-20T10:00:00Z',
        updatedAt: '2026-10-25T11:00:00Z',
        unreadCount: 2,
      };

      const vm = mapConversationDtoToViewModel(dto as any);
      expect(vm.id).toBe('conv-1');
      expect(vm.contactName).toBe('Laura Ospina');
      expect(vm.channel).toBe('whatsapp');
      expect(vm.unreadCount).toBe(2);
      expect(vm.createdAt).toBeInstanceOf(Date);
    });
  });

  describe('Components', () => {
    it('renders MessageBubble correctly for customer and agent messages', () => {
      const customerMsg: MessageViewModel = {
        id: 'msg-1',
        conversationId: 'conv-1',
        sender: 'customer',
        senderName: 'Laura',
        text: 'Hola, tengo una pregunta sobre mi pedido.',
        createdAt: new Date('2026-10-26T14:30:00Z'),
        status: 'read',
      };

      const { rerender } = render(<MessageBubble message={customerMsg} />);
      expect(screen.getByText('Hola, tengo una pregunta sobre mi pedido.')).toBeInTheDocument();

      const agentMsg: MessageViewModel = {
        id: 'msg-2',
        conversationId: 'conv-1',
        sender: 'agent',
        senderName: 'Asesor Mateo',
        text: '¡Con gusto te ayudo! Dame tu número de guía.',
        createdAt: new Date('2026-10-26T14:31:00Z'),
        status: 'delivered',
      };

      rerender(<MessageBubble message={agentMsg} />);
      expect(screen.getByText('¡Con gusto te ayudo! Dame tu número de guía.')).toBeInTheDocument();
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

    it('renders HandoffBanner with take and release actions', () => {
      const onTake = vi.fn();
      const onRelease = vi.fn();
      const onClose = vi.fn();

      const conv: ConversationViewModel = {
        id: 'conv-1',
        contactId: 'ct-1',
        contactName: 'Cliente Demo',
        contactPhone: '+573000000000',
        channel: 'whatsapp',
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mockSubscription = {
        isTrialActive: false,
        isTrialExpired: false,
        plan: 'pro',
        daysLeft: 14,
        hasFeature: () => true,
        checkLimit: () => ({ allowed: true, current: 0, max: 1000, remaining: 1000 }),
        isLoading: false,
      } as any;

      render(
        <EntitlementsProvider
          user={{ id: 'usr-1', email: 'owner@salepilot.co', fullName: 'Owner', role: 'owner' } as any}
          isAuthenticated={true}
          subscription={mockSubscription}
        >
          <HandoffBanner
            conversation={conv}
            onTake={onTake}
            onRelease={onRelease}
            onClose={onClose}
            isTaking={false}
            isReleasing={false}
            isClosing={false}
          />
        </EntitlementsProvider>
      );

      const takeBtn = screen.getByRole('button', { name: /tomar conversación/i });
      fireEvent.click(takeBtn);
      expect(onTake).toHaveBeenCalled();
    });

    it('renders Window24hNotice and invokes onShowTemplates', () => {
      const onShowTemplates = vi.fn();
      render(<Window24hNotice onShowTemplates={onShowTemplates} />);
      expect(screen.getByText(/ventana de 24h vencida/i)).toBeInTheDocument();

      const templateBtn = screen.getByRole('button', { name: /usar plantilla/i });
      fireEvent.click(templateBtn);
      expect(onShowTemplates).toHaveBeenCalled();
    });

    it('renders ConversationListItem with contact info and badges', () => {
      const conv: ConversationViewModel = {
        id: 'conv-101',
        contactId: 'ct-101',
        contactName: 'Mariana Duque',
        contactPhone: '+573109876543',
        channel: 'whatsapp',
        status: 'open',
        unreadCount: 3,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastMessage: {
          text: '¿Tienen talla L?',
          sender: 'customer',
          createdAt: new Date(),
        },
      };

      render(
        <MemoryRouter>
          <ConversationListItem conversation={conv} isActive={false} onClick={vi.fn()} />
        </MemoryRouter>
      );

      expect(screen.getByText('Mariana Duque')).toBeInTheDocument();
      expect(screen.getByText('¿Tienen talla L?')).toBeInTheDocument();
      expect(screen.getByText('3')).toBeInTheDocument();
    });
  });

  describe('Pages: Conversations', () => {
    it('renders conversations page with list and handles selection', async () => {
      render(
        <AppProviders>
          <MemoryRouter initialEntries={['/admin/conversations']}>
            <Routes>
              <Route path="/admin/conversations" element={<Conversations />} />
              <Route path="/admin/conversations/:id" element={<Conversations />} />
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
