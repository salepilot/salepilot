import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { startMockWorker } from '@/mocks/browser';
import { QueryProvider } from '@/shared/api/QueryProvider';

class Boundary extends React.Component<{ children: React.ReactNode }, { message: string | null }> {
  override state = { message: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }
  override render() {
    return this.state.message ? <p role="alert">{this.state.message}</p> : this.props.children;
  }
}

describe('QueryProvider y los mocks de la API', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the app once the mock worker has started', async () => {
    vi.mocked(startMockWorker).mockResolvedValueOnce(undefined);
    render(
      <QueryProvider>
        <p>Contenido de la app</p>
      </QueryProvider>,
    );
    expect(await screen.findByText('Contenido de la app')).toBeInTheDocument();
  });

  it('fails loudly instead of running against a broken mock layer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(startMockWorker).mockRejectedValueOnce(new Error('service worker bloqueado'));

    render(
      <Boundary>
        <QueryProvider>
          <p>Contenido de la app</p>
        </QueryProvider>
      </Boundary>,
    );

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/no se pudieron iniciar los mocks de la api/i));
    expect(screen.queryByText('Contenido de la app')).toBeNull();
  });
});
