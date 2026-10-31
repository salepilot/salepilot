// @vitest-environment jsdom
import { StrictMode } from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { SessionProvider } from '@/shared/session';
import type { UserRole } from '@/shared/entitlements';
import { SetupGuideMenuLink } from '@/features/onboarding/components/SetupGuideMenuLink';

const user = (role: UserRole) => ({ id: 'usr_1', email: 'laura@ejemplo.co', fullName: 'Laura Gómez', role, tenantId: 'ten_1' });

const wrap = (path: string, role: UserRole = 'owner') => (
  <StrictMode>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SessionProvider user={user(role)} isAuthenticated logout={async () => undefined}>
        <MemoryRouter initialEntries={[path]}>
          <SetupGuideMenuLink className="menu-link" onNavigate={() => undefined} />
        </MemoryRouter>
      </SessionProvider>
    </QueryClientProvider>
  </StrictMode>
);

const progress = (completed: boolean[]) =>
  HttpResponse.json({ steps: completed.map((done, index) => ({ id: `connect_channel_${index}`, label: `Paso ${index + 1}`, completed: done, completedAt: done ? '2026-10-20T00:00:00Z' : null })) });

describe('Guía de configuración en el panel', { timeout: 30_000 }, () => {
  afterEach(() => cleanup());

  it('adds the guide to the menus with the count', async () => {
    server.use(http.get('/api/v1/onboarding/progress', () => progress([true, false, false])));
    render(wrap('/orders'));
    const link = await screen.findByRole('link', { name: /guía de configuración/i });
    expect(link).toHaveAttribute('href', '/onboarding');
    expect(link).toHaveTextContent('1/3');
  });

  it('does not repeat itself on the guide page, but the menu entry stays', async () => {
    server.use(http.get('/api/v1/onboarding/progress', () => progress([true, false, false])));
    render(wrap('/onboarding'));
    await screen.findByRole('link', { name: /guía de configuración/i });
  });

  it('disappears once the server says every step is done', async () => {
    let calls = 0;
    server.use(http.get('/api/v1/onboarding/progress', () => { calls += 1; return progress([true, true, true]); }));
    render(wrap('/orders'));
    await waitFor(() => expect(calls).toBeGreaterThan(0));
    expect(screen.queryByRole('link', { name: /guía de configuración/i })).toBeNull();
  });

  it('shows nothing and does not ask the server when the person is not owner or admin', async () => {
    let calls = 0;
    server.use(http.get('/api/v1/onboarding/progress', () => { calls += 1; return progress([false, false]); }));
    render(wrap('/orders', 'agent'));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(calls).toBe(0);
    expect(screen.queryByRole('link', { name: /guía de configuración/i })).toBeNull();
  });

  it('stays quiet and never invents progress when the server fails', async () => {
    let calls = 0;
    server.use(http.get('/api/v1/onboarding/progress', () => { calls += 1; return HttpResponse.json({ code: 'server_error', message: 'x', requestId: 'r' }, { status: 500 }); }));
    render(wrap('/orders'));
    await waitFor(() => expect(calls).toBeGreaterThan(0));
    expect(screen.queryByRole('link', { name: /guía de configuración/i })).toBeNull();
  });
});
