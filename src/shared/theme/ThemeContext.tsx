import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useMediaQuery } from '@/shared/hooks';
import { DARK_CLASS, DARK_SCHEME_QUERY } from './theme.constants';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ResolvedTheme = 'light' | 'dark';

type ThemeContextType = {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_MODE_KEY = 'app_theme_mode';

interface ThemeProviderProps {
  children: React.ReactNode;
  /** Fija el tema ignorando la preferencia guardada y la del sistema (la tienda pública es siempre clara). */
  forcedTheme?: ResolvedTheme;
}

/** Tema de la aplicación: claro, oscuro o automático. La personalización por negocio vive en storefront-theme. */
export const ThemeProvider = ({ children, forcedTheme }: ThemeProviderProps) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_MODE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'auto') {
      return saved;
    }
    return 'auto';
  });
  const systemPrefersDark = useMediaQuery(DARK_SCHEME_QUERY);
  const resolvedTheme: ResolvedTheme = forcedTheme ?? (themeMode === 'auto'
    ? systemPrefersDark ? 'dark' : 'light'
    : themeMode);
  const attributeMode: ThemeMode = forcedTheme ?? themeMode;

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem(THEME_MODE_KEY, mode);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = attributeMode;
    document.documentElement.classList.toggle(DARK_CLASS, resolvedTheme === 'dark');
  }, [attributeMode, resolvedTheme]);

  const value = useMemo(() => ({
    themeMode,
    resolvedTheme,
    setThemeMode,
  }), [themeMode, resolvedTheme, setThemeMode]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

const MISSING_PROVIDER = 'useTheme requiere ThemeProvider';

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error(MISSING_PROVIDER);
  return context;
};
