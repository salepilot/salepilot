import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { db } from '@/mocks/db';
import { parseSseBuffer } from '@/shared/api';
import { analytics } from '@/shared/analytics';
import { AssistantChat } from '@/features/assistant/components/AssistantChat';
import { emitAssistantEvent } from '@/mocks/storeHandlers';

const renderChat = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AssistantChat />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const ask = async (text: string) => {
  fireEvent.change(screen.getByLabelText(/escribe tu mensaje/i), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /^enviar$/i }));
};

describe('Assistant stream parsing', () => {
  it('parses complete typed blocks and keeps the unfinished tail', () => {
    const buffer =
      'data: {"type":"AssistantTextBlock","text":"Hola"}\n\n' +
      'data: {"type":"AssistantProductRefsBlock","productIds":["prd_1"]}\n\n' +
      'data: {"type":"AssistantTextBlock","te';
    const { blocks, rest } = parseSseBuffer(buffer);
    expect(blocks).toEqual([
      { type: 'AssistantTextBlock', text: 'Hola' },
      { type: 'AssistantProductRefsBlock', productIds: ['prd_1'] },
    ]);
    expect(rest).toContain('"te');
  });

  it('ignores [DONE], invalid JSON and unknown or malformed blocks', () => {
    const buffer =
      'data: [DONE]\n\n' +
      'data: no es json\n\n' +
      'data: {"type":"BloqueInventado","x":1}\n\n' +
      'data: {"type":"AssistantProductRefsBlock","productIds":"prd_1"}\n\n' +
      'data: {"type":"AssistantQuickRepliesBlock","options":["Sí"]}\n\n';
    const { blocks } = parseSseBuffer(buffer);
    expect(blocks).toEqual([{ type: 'AssistantQuickRepliesBlock', options: ['Sí'] }]);
  });
});

describe('Component: AssistantChat', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    analytics.clear();
  });

  it('sends the person to the product page when the product needs a size or color choice', async () => {
    renderChat();
    await ask('busco lazo rojo');

    expect(await screen.findByText(/encontré estas opciones/i)).toBeInTheDocument();
    expect(await screen.findAllByRole('link', { name: /ver opciones/i })).not.toHaveLength(0);
    // Sin elección de variante no hay botón de agregar, y el carrito sigue vacío
    expect(screen.queryByRole('button', { name: /agregar al carrito/i })).toBeNull();
    expect(db.carts.size).toBe(0);
  });

  it('hydrates a simple product from the real catalog and adds it to the cart only on click', async () => {
    const product = db.products[1];
    server.use(
      http.get('/api/v1/store/products/by-id/:id', () => HttpResponse.json({ ...product, variants: [] })),
    );
    renderChat();
    await ask('busco torre aros');

    const addButton = await screen.findByRole('button', { name: /agregar al carrito/i });
    // Nada se agrega solo: el carrito está vacío hasta que la persona hace clic
    expect(db.carts.size).toBe(0);
    fireEvent.click(addButton);

    await waitFor(() => expect(screen.getByRole('button', { name: /agregado/i })).toBeDisabled());
    const [cart] = [...db.carts.values()];
    expect(cart?.lines.length).toBe(1);
    expect(screen.getByText(/agregaste .* al carrito/i)).toBeInTheDocument();
    expect(analytics.getEvents().some((event) => event.event === 'assistant_add_to_cart')).toBe(true);
  });

  it('sends a bookable service to its page to reserve and never offers the cart', async () => {
    const product = db.products[1];
    const service = await (await fetch('/api/v1/store/products/taller-manualidades-ninos')).json();
    server.use(http.get('/api/v1/store/products/by-id/:id', () => HttpResponse.json({ ...product, variants: [], booking: service.booking })));
    renderChat();
    await ask('busco torre aros');

    const reserve = await screen.findByRole('link', { name: /reservar/i });
    expect(reserve).toHaveAttribute('href', expect.stringContaining(product?.slug ?? ''));
    expect(screen.queryByRole('button', { name: /agregar al carrito/i })).toBeNull();
    expect(db.carts.size).toBe(0);
  });

  it('shows quick replies that send the option as the next message', async () => {
    renderChat();
    await ask('hola');
    const option = await screen.findByRole('button', { name: /ver ofertas/i });
    fireEvent.click(option);
    expect(await screen.findAllByText(/ver ofertas/i)).not.toHaveLength(0);
    expect(analytics.getEvents().some((event) => event.event === 'assistant_quick_reply')).toBe(true);
  });

  it('tracks the opening suggestions that people choose', async () => {
    renderChat();
    fireEvent.click(screen.getByRole('button', { name: /buscar un regalo/i }));
    expect(
      analytics
        .getEvents()
        .some((event) => event.event === 'assistant_starter_click' && event.properties.starter === 'gift'),
    ).toBe(true);
  });

  it('never renders a product id that does not exist in the catalog', async () => {
    server.use(
      http.post('/api/v1/store/assistant/messages', () =>
        new HttpResponse(
          'data: {"type":"AssistantTextBlock","text":"Mira esto"}\n\ndata: {"type":"AssistantProductRefsBlock","productIds":["prd_inventado"]}\n\ndata: [DONE]\n\n',
          { headers: { 'Content-Type': 'text/event-stream' } },
        ),
      ),
    );
    renderChat();
    await ask('algo');
    expect(await screen.findByText('Mira esto')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: /agregar al carrito/i })).toBeNull());
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('announces the handoff to a human advisor', async () => {
    renderChat();
    fireEvent.click(screen.getByRole('button', { name: /hablar con un asesor/i }));
    expect(await screen.findByText(/te estamos comunicando con un asesor humano/i)).toBeInTheDocument();
    expect(analytics.getEvents().some((event) => event.event === 'assistant_handoff_request')).toBe(true);
  });

  it('shows an error with the request id when the assistant fails', async () => {
    server.use(
      http.post('/api/v1/store/assistant/messages', () =>
        HttpResponse.json({ code: 'server_error', message: 'caído', requestId: 'req_assist_5' }, { status: 500 }),
      ),
    );
    renderChat();
    await ask('hola');
    expect(await screen.findByText(/no pudimos contactar al asistente/i)).toBeInTheDocument();
    expect(screen.getByText(/req_assist_5/)).toBeInTheDocument();
  });

  it('sends the product and cart in context and keeps the cookie on the same origin', async () => {
    const seen: { body?: Record<string, unknown>; credentials?: string } = {};
    server.use(
      http.post('/api/v1/store/assistant/messages', async ({ request }) => {
        seen.body = (await request.clone().json()) as Record<string, unknown>;
        seen.credentials = request.credentials;
        return new HttpResponse('data: {"type":"AssistantTextBlock","text":"Listo"}\n\ndata: [DONE]\n\n', {
          headers: { 'Content-Type': 'text/event-stream', 'X-Conversation-Id': 'conv_ctx_1', 'X-Conversation-Token': 'ctok_conv_ctx_1' },
        });
      }),
    );
    renderChat();
    await ask('hola');
    await screen.findByText('Listo');
    expect(seen.body).toMatchObject({ text: 'hola', context: { productId: null, cartId: null } });
    expect(seen.credentials).toBe('same-origin');
  });

  it('shows what the team writes through the live stream, without repeating the bot reply, and keeps the token in memory only', async () => {
    renderChat();
    await ask('hola');
    await screen.findByText(/qué estás buscando/i);
    const conversationId = (sessionStorage.getItem('assistant-conversation') ?? '').split('|')[0] ?? '';
    expect(conversationId).toMatch(/^conv_store_/);
    const botText = screen.getAllByText(/qué estás buscando/i)[0]?.textContent ?? '';
    const botReplies = screen.getAllByText(/qué estás buscando/i).length;

    // Primero una respuesta del equipo (el flujo en vivo ya está conectado cuando llega).
    await waitFor(() => {
      emitAssistantEvent(conversationId, { type: 'AssistantTextBlock', text: 'Soy Laura, del equipo. Te ayudo con tu pedido.' });
      expect(screen.getAllByText(/soy laura, del equipo/i).length).toBeGreaterThan(0);
    });
    // El flujo en vivo repite lo que el bot ya respondió en la petición: no se duplica.
    emitAssistantEvent(conversationId, { type: 'AssistantTextBlock', text: botText });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getAllByText(/qué estás buscando/i)).toHaveLength(botReplies);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('ctok_');
    expect(JSON.stringify({ ...localStorage })).not.toContain('ctok_');
  });

  it('asks for a person with the handoff endpoint once the conversation exists', async () => {
    let reason: unknown = 'sin llamar';
    server.use(
      http.post('/api/v1/store/assistant/handoff', async ({ request }) => {
        reason = ((await request.json()) as { reason?: string | null }).reason;
        return HttpResponse.json({ status: 'waiting_agent' });
      }),
    );
    renderChat();
    await ask('hola');
    await screen.findByText(/qué estás buscando/i);
    fireEvent.click(screen.getAllByRole('button', { name: /^hablar con un asesor$/i }).at(-1) as HTMLElement);
    expect(await screen.findByText(/avisamos al equipo/i)).toBeInTheDocument();
    expect(reason).toBe('Quiero hablar con un asesor');
  });

  it('keeps only an opaque conversation id with an expiry in session storage', async () => {
    renderChat();
    await ask('hola');
    await screen.findByText(/qué estás buscando/i);
    const stored = sessionStorage.getItem('assistant-conversation') ?? '';
    expect(stored).toMatch(/^conv_store_\d+\|\d+$/);
    expect(localStorage.length).toBe(0);
  });
});
