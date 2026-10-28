import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useMediaQuery } from '@/shared/hooks';
import { DARK_CLASS, DARK_SCHEME_QUERY, DEFAULT_CURRENCY, DEFAULT_PRIMARY_COLOR, DEFAULT_TYPOGRAPHY } from './theme.constants';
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

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_MODE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'auto') {
      return saved;
    }
    return 'auto';
  });
  const systemPrefersDark = useMediaQuery(DARK_SCHEME_QUERY);
  const resolvedTheme: ResolvedTheme = themeMode === 'auto'
    ? systemPrefersDark ? 'dark' : 'light'
    : themeMode;

  const [primaryColor, setPrimaryColorState] = useState(DEFAULT_PRIMARY_COLOR);
  const [logo, setLogoState] = useState<string | null>(null);
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [exchangeRate, setExchangeRate] = useState(4100);
  const [typography, setTypographyState] = useState<string>(DEFAULT_TYPOGRAPHY);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    localStorage.setItem(THEME_MODE_KEY, mode);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    document.documentElement.classList.toggle(DARK_CLASS, resolvedTheme === 'dark');
  }, [themeMode, resolvedTheme]);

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

const MISSING_PROVIDER = 'useTheme requiere ThemeProvider';

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error(MISSING_PROVIDER);
  return context;
};
