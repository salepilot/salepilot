import { createContext, useContext, useState, useEffect } from 'react';

type ThemeContextType = {
  primaryColor: string;
  setPrimaryColor: (color: string) => void;
  logo: string | null;
  setLogo: (logo: string | null) => void;
  currency: string;
  setCurrency: (currency: string) => void;
  exchangeRate: number;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const [primaryColor, setPrimaryColor] = useState('#4F46E5');
  const [logo, setLogo] = useState<string | null>(null);
  const [currency, setCurrency] = useState('COP');
  const [exchangeRate, setExchangeRate] = useState(4100);

  useEffect(() => {
    document.documentElement.style.setProperty('--color-primary', primaryColor);
  }, [primaryColor]);

  useEffect(() => {
      if (currency === 'USD') setExchangeRate(1);
      else if (currency === 'EUR') setExchangeRate(0.92);
      else if (currency === 'MXN') setExchangeRate(17.5);
      else if (currency === 'COP') setExchangeRate(4100);
      else setExchangeRate(1);
  }, [currency]);

  return (
    <ThemeContext.Provider value={{ primaryColor, setPrimaryColor, logo, setLogo, currency, setCurrency, exchangeRate }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};
