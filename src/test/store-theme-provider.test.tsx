// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { StoreThemeProvider, useStoreTheme } from '@/shared/theme';

const ThemeProbe = () => {
  const theme = useStoreTheme();
  return (
    <output>{`${theme.primaryColor}|${theme.secondaryColor}|${theme.typography}|${theme.isCustom}`}</output>
  );
};

const getScope = (container: HTMLElement): HTMLElement => {
  const scope = container.querySelector('[data-store-theme]');
  if (!(scope instanceof HTMLElement)) throw new Error('No se encontró el scope del tema de tienda');
  return scope;
};

const LogoProbe = () => {
  const { logoUrl } = useStoreTheme();
  return <output>{logoUrl ?? 'sin-logo'}</output>;
};

describe('StoreThemeProvider', () => {
  it('uses the default tokens when no store is configured', () => {
    const { container } = render(
      <StoreThemeProvider>
        <ThemeProbe />
      </StoreThemeProvider>
    );

    expect(screen.getByRole('status')).toHaveTextContent('#4F46E5|#4338CA|system|false');

    const scope = getScope(container);
    expect(scope).not.toHaveAttribute('data-custom-theme');
    expect(scope.style.getPropertyValue('--primary-color')).toBe('');
    expect(scope.style.getPropertyValue('--secondary-color')).toBe('');
    expect(document.documentElement.style.getPropertyValue('--primary-color')).toBe('');
  });

  it('injects the store colors as CSS variables only inside its scope', async () => {
    const { container } = render(
      <StoreThemeProvider theme={{ primaryColor: '#2563eb', accentColor: '#0f172a' }}>
        <ThemeProbe />
      </StoreThemeProvider>
    );

    expect(screen.getByRole('status')).toHaveTextContent('#2563eb|#0f172a|system|true');

    const scope = getScope(container);
    await waitFor(() => {
      expect(scope.style.getPropertyValue('--primary-color')).toBe('#2563eb');
      expect(scope.style.getPropertyValue('--primary-color-hover')).not.toBe('');
      expect(scope.style.getPropertyValue('--primary-color-contrast')).not.toBe('');
      expect(scope.style.getPropertyValue('--secondary-color')).toBe('#0f172a');
    });
    expect(scope).toHaveAttribute('data-custom-theme');
    expect(document.documentElement.style.getPropertyValue('--primary-color')).toBe('');
  });

  it('falls back to the defaults with invalid colors and clears stale overrides', async () => {
    const { container, rerender } = render(
      <StoreThemeProvider theme={{ primaryColor: '#2563eb', accentColor: '#0f172a' }}>
        <ThemeProbe />
      </StoreThemeProvider>
    );
    const scope = getScope(container);

    await waitFor(() => {
      expect(scope.style.getPropertyValue('--secondary-color')).toBe('#0f172a');
    });

    rerender(
      <StoreThemeProvider theme={{ primaryColor: 'no-es-un-color' }}>
        <ThemeProbe />
      </StoreThemeProvider>
    );

    expect(screen.getByRole('status')).toHaveTextContent('#4F46E5|#4338CA|system|false');
    await waitFor(() => {
      expect(scope.style.getPropertyValue('--primary-color')).toBe('');
      expect(scope.style.getPropertyValue('--secondary-color')).toBe('');
    });
    expect(scope).not.toHaveAttribute('data-custom-theme');
  });

  it('keeps the app theme untouched when the store theme changes', async () => {
    document.documentElement.style.setProperty('--primary-color', '#4f46e5');
    const { container } = render(
      <StoreThemeProvider theme={{ primaryColor: '#dc2626' }}>
        <ThemeProbe />
      </StoreThemeProvider>
    );
    const scope = getScope(container);

    await waitFor(() => {
      expect(scope.style.getPropertyValue('--primary-color')).toBe('#dc2626');
    });
    expect(document.documentElement.style.getPropertyValue('--primary-color')).toBe('#4f46e5');

    document.documentElement.style.removeProperty('--primary-color');
  });

  it('applies the tenant typography only inside the store scope', async () => {
    const { container } = render(
      <StoreThemeProvider theme={{ typography: 'poppins' }}>
        <ThemeProbe />
      </StoreThemeProvider>
    );
    const scope = getScope(container);

    expect(screen.getByRole('status')).toHaveTextContent('#4F46E5|#4338CA|poppins|false');
    await waitFor(() => {
      expect(scope.style.getPropertyValue('--font-family')).toContain('Poppins');
    });
    expect(document.documentElement.style.getPropertyValue('--font-family')).toBe('');
  });

  it('exposes only validated https logos and falls back to null', () => {
    const { rerender } = render(
      <StoreThemeProvider theme={{ logoUrl: 'https://cdn.ejemplo.co/logo.png' }}>
        <LogoProbe />
      </StoreThemeProvider>
    );

    expect(screen.getByRole('status')).toHaveTextContent('https://cdn.ejemplo.co/logo.png');

    rerender(
      <StoreThemeProvider theme={{ logoUrl: 'http://cdn.ejemplo.co/logo.png' }}>
        <LogoProbe />
      </StoreThemeProvider>
    );

    expect(screen.getByRole('status')).toHaveTextContent('sin-logo');
  });
});
