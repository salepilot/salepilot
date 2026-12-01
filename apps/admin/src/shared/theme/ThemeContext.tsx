import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMediaQuery } from '@/shared/hooks';
import { DARK_CLASS, DARK_SCHEME_QUERY, THEME_ATTRIBUTE } from './theme.constants';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextType {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/** Única clave que el Control Plane guarda en el navegador: el modo de tema. Nunca datos de la cuenta ni tokens. */
export const THEME_MODE_KEY = 'app_theme_mode';

const readSavedMode = (): ThemeMode => {
  try {
    const saved = localStorage.getItem(THEME_MODE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'auto') return saved;
  } catch {
    // Almacenamiento bloqueado: se usa el tema automático.
  }
  return 'auto';
};

/** Tema del Control Plane: claro (por defecto en el sistema), oscuro y automático, con tokens semánticos. */
export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readSavedMode);
  const systemPrefersDark = useMediaQuery(DARK_SCHEME_QUERY);
  const resolvedTheme: ResolvedTheme = themeMode === 'auto' ? (systemPrefersDark ? 'dark' : 'light') : themeMode;

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_MODE_KEY, mode);
    } catch {
      // Sin almacenamiento el tema vale solo para esta visita.
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute(THEME_ATTRIBUTE, themeMode);
    document.documentElement.classList.toggle(DARK_CLASS, resolvedTheme === 'dark');
  }, [themeMode, resolvedTheme]);

  const value = useMemo(() => ({ themeMode, resolvedTheme, setThemeMode }), [themeMode, resolvedTheme, setThemeMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

const MISSING_PROVIDER = 'useTheme requiere ThemeProvider';

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error(MISSING_PROVIDER);
  return context;
};
