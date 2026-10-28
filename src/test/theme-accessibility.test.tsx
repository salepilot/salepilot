/* eslint-disable i18next/no-literal-string */
// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider, useTheme } from '@/shared/theme';
import { getAccessibleTextColor, getContrastRatio } from '@/shared/theme/tenant';

const ThemeProbe = () => {
  const { themeMode, resolvedTheme, setThemeMode } = useTheme();

  return (
    <div>
      <output>{`${themeMode}:${resolvedTheme}`}</output>
      <button onClick={() => setThemeMode('dark')}>Set dark theme</button>
      <button onClick={() => setThemeMode('light')}>Set light theme</button>
    </div>
  );
};

describe('theme accessibility and mode changes', () => {
  beforeEach(() => {
    localStorage.removeItem('app_theme_mode');
    document.documentElement.classList.remove('dark');
    document.documentElement.removeAttribute('data-theme');
  });

  it('switches the root theme and dark utility class together', async () => {
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Set dark theme' }));

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('dark');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(screen.getByText('dark:dark')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Set light theme' }));

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('light');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
  });

  it.each(['#4f46e5', '#a5b4fc', '#7f44aa', '#ffcc00'])(
    'chooses a readable foreground for tenant primary color %s',
    (primaryColor) => {
      const foreground = getAccessibleTextColor(primaryColor);
      expect(getContrastRatio(primaryColor, foreground)).toBeGreaterThanOrEqual(4.5);
    }
  );

  it('uses the darker foreground for a light tenant primary color', () => {
    expect(getAccessibleTextColor('#ffcc00')).toBe('#111827');
  });
});
