import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { DARK_CLASS, DARK_SCHEME_QUERY, THEME_ATTRIBUTE, THEME_MISSING_PROVIDER, THEME_MODE_KEY } from './theme.constants';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeContextType {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const readSavedMode = (): ThemeMode => {
  try {
    const saved = localStorage.getItem(THEME_MODE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'auto') return saved;
  } catch {
    // Almacenamiento bloqueado (ventana privada, política del navegador): se usa el tema automático.
  }
  return 'auto';
};

export interface ThemeProviderProps {
  children: ReactNode;
  /** Fija el tema ignorando la preferencia guardada y la del sistema (la tienda pública es siempre clara). */
  forcedTheme?: ResolvedTheme | undefined;
}

/**
 * Tema compartido por el panel y el Control Plane: claro, oscuro o automático, con tokens semánticos. Escribe el modo
 * en `data-theme` y la clase `dark` en el documento; guarda solo el modo (`app_theme_mode`) y tolera un almacenamiento
 * bloqueado. La personalización por negocio de la tienda vive aparte (storefront-theme).
 */
export const ThemeProvider = ({ children, forcedTheme }: ThemeProviderProps) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readSavedMode);
  const systemPrefersDark = useMediaQuery(DARK_SCHEME_QUERY);
  const resolvedTheme: ResolvedTheme = forcedTheme ?? (themeMode === 'auto' ? (systemPrefersDark ? 'dark' : 'light') : themeMode);
  const attributeMode: ThemeMode = forcedTheme ?? themeMode;

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_MODE_KEY, mode);
    } catch {
      // Sin almacenamiento el tema vale solo para esta visita.
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute(THEME_ATTRIBUTE, attributeMode);
    document.documentElement.classList.toggle(DARK_CLASS, resolvedTheme === 'dark');
  }, [attributeMode, resolvedTheme]);

  const value = useMemo(() => ({ themeMode, resolvedTheme, setThemeMode }), [themeMode, resolvedTheme, setThemeMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error(THEME_MISSING_PROVIDER);
  return context;
};
