import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { applyTenantStyles, validateHexColor, validateHttpsUrl, validateTypography, TenantCustomization } from './tenant';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ResolvedTheme = 'light' | 'dark';

type ThemeContextType = {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  primaryColor: string;
  setPrimaryColor: (color: string) => void;
  logo: string | null;
  setLogo: (logo: string | null) => void;
  currency: string;
  setCurrency: (currency: string) => void;
  exchangeRate: number;
  typography: string;
  setTypography: (font: string) => void;
  updateTenantConfig: (config: TenantCustomization) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_MODE_KEY = 'app_theme_mode';
const getSystemPrefersDark = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_MODE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'auto') {
      return saved;
    }
    return 'auto';
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState(getSystemPrefersDark);
  const resolvedTheme: ResolvedTheme = themeMode === 'auto'
    ? systemPrefersDark ? 'dark' : 'light'
    : themeMode;

  const [primaryColor, setPrimaryColorState] = useState('#4F46E5');
  const [logo, setLogoState] = useState<string | null>(null);
  const [currency, setCurrency] = useState('COP');
  const [exchangeRate, setExchangeRate] = useState(4100);
  const [typography, setTypographyState] = useState<string>('system');

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem(THEME_MODE_KEY, mode);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
  }, [themeMode, resolvedTheme]);

  useEffect(() => {
    if (themeMode !== 'auto') return;

    if (typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemTheme = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };

    setSystemPrefersDark(mediaQuery.matches);
    mediaQuery.addEventListener('change', updateSystemTheme);
    return () => mediaQuery.removeEventListener('change', updateSystemTheme);
  }, [themeMode]);

  const setPrimaryColor = useCallback((color: string) => {
    const valid = validateHexColor(color);
    if (valid) {
      setPrimaryColorState(valid);
      const config: TenantCustomization = {
        primaryColor: valid,
        typography: validateTypography(typography),
      };
      if (logo) config.logoUrl = logo;
      applyTenantStyles(config);
    }
  }, [logo, typography]);

  const setLogo = useCallback((logoUrl: string | null) => {
    if (!logoUrl) {
      setLogoState(null);
      return;
    }
    const validUrl = validateHttpsUrl(logoUrl);
    if (validUrl) {
      setLogoState(validUrl);
    }
  }, []);

  const setTypography = useCallback((font: string) => {
    const validFont = validateTypography(font);
    setTypographyState(validFont);
    const config: TenantCustomization = {
      primaryColor,
      typography: validFont,
    };
    if (logo) config.logoUrl = logo;
    applyTenantStyles(config);
  }, [primaryColor, logo]);

  const updateTenantConfig = useCallback((config: TenantCustomization) => {
    if (config.primaryColor) {
      const validColor = validateHexColor(config.primaryColor);
      if (validColor) setPrimaryColorState(validColor);
    }
    if (config.logoUrl) {
      const validLogo = validateHttpsUrl(config.logoUrl);
      if (validLogo) setLogoState(validLogo);
    }
    if (config.typography) {
      const validFont = validateTypography(config.typography);
      setTypographyState(validFont);
    }
    applyTenantStyles(config);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronizing exchange rate with currency change is intentional here
    if (currency === 'USD') setExchangeRate(1);
    else if (currency === 'EUR') setExchangeRate(0.92);
    else if (currency === 'MXN') setExchangeRate(17.5);
    else if (currency === 'COP') setExchangeRate(4100);
    else setExchangeRate(1);
  }, [currency]);

  const value = useMemo(() => ({
    themeMode,
    resolvedTheme,
    setThemeMode,
    primaryColor,
    setPrimaryColor,
    logo,
    setLogo,
    currency,
    setCurrency,
    exchangeRate,
    typography,
    setTypography,
    updateTenantConfig,
  }), [
    themeMode,
    resolvedTheme,
    setThemeMode,
    primaryColor,
    setPrimaryColor,
    logo,
    setLogo,
    currency,
    setCurrency,
    exchangeRate,
    typography,
    setTypography,
    updateTenantConfig,
  ]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};
