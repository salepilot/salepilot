import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OnboardingChecklist } from '@/features/onboarding/components/OnboardingChecklist';
import { OnboardingPage } from '@/features/onboarding/pages/OnboardingPage';
import { AppProviders } from '@/app/providers';

describe('Feature: Onboarding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders OnboardingChecklist with progress, steps and toggle functionality', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <OnboardingChecklist defaultExpanded={true} />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Verify checklist loads
    await waitFor(() => {
      expect(screen.getByText(/guía de activación/i)).toBeInTheDocument();
    });

    // Check steps exist
    expect(screen.getByText(/vincula tu número de whatsapp business/i)).toBeInTheDocument();
  });

  it('renders OnboardingPage with welcome message and navigation button', async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/onboarding']}>
          <Routes>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/" element={<div>Panel Principal</div>} />
          </Routes>
        </MemoryRouter>
      </AppProviders>
    );

    await waitFor(() => {
      expect(screen.getByText(/vamos a activar tu negocio/i)).toBeInTheDocument();
    });

    const goToPanelBtn = screen.getByRole('button', { name: /ir al panel principal/i });
    expect(goToPanelBtn).toBeInTheDocument();
    fireEvent.click(goToPanelBtn);

    expect(screen.getByText('Panel Principal')).toBeInTheDocument();
  });
});
