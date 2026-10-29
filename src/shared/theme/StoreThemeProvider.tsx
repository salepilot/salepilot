import React, { createContext, useContext, useLayoutEffect, useMemo, useRef } from 'react';
import { DEFAULT_PRIMARY_COLOR, DEFAULT_SECONDARY_COLOR, DEFAULT_TYPOGRAPHY } from './theme.constants';
import {
  applyTenantStyles,
  resetTenantStyles,
  validateHexColor,
  validateHttpsUrl,
  validateTypography,
  type AllowedTenantTypography,
} from './tenant';

/**
 * Configuración de diseño que puede personalizar cada tienda.
 * `accentColor` es el nombre que usa el contrato (`StoreConfig.allowedThemeTokens`)
 * y se expone como `--secondary-color`.
 */
export interface StoreThemeConfig {
  primaryColor?: string | undefined;
  accentColor?: string | undefined;
  typography?: AllowedTenantTypography | undefined;
  logoUrl?: string | undefined;
}

/** Valores resueltos del tema de una tienda, con los valores por defecto aplicados. */
export interface StoreThemeTokens {
  primaryColor: string;
  secondaryColor: string;
  typography: AllowedTenantTypography;
  /** Logotipo validado de la tienda, o `null` si no configuró uno. */
  logoUrl: string | null;
  /** `true` cuando la tienda define un color principal válido. */
  isCustom: boolean;
}

interface StoreThemeProviderProps {
  /** Configuración de la tienda; si falta, se usan los valores por defecto del tema. */
  theme?: StoreThemeConfig | null;
  className?: string;
  children: React.ReactNode;
}

const DEFAULT_TOKENS: StoreThemeTokens = {
  primaryColor: DEFAULT_PRIMARY_COLOR,
  secondaryColor: DEFAULT_SECONDARY_COLOR,
  typography: DEFAULT_TYPOGRAPHY,
  logoUrl: null,
  isCustom: false,
};

const StoreThemeContext = createContext<StoreThemeTokens | undefined>(undefined);

/**
 * Aísla el tema de una tienda del tema propio de la app: inyecta los valores
 * como variables CSS en su propio contenedor y nunca en `document.documentElement`.
 * Sin configuración, el scope conserva los valores por defecto declarados en `index.css`.
 */
export const StoreThemeProvider: React.FC<StoreThemeProviderProps> = ({ theme, className, children }) => {
  const scopeRef = useRef<HTMLDivElement>(null);
  const primaryColor = validateHexColor(theme?.primaryColor);
  const secondaryColor = validateHexColor(theme?.accentColor);
  const typography = validateTypography(theme?.typography);
  const logoUrl = validateHttpsUrl(theme?.logoUrl);

  // Antes de pintar: evita el destello del tema por defecto en la primera carga del tenant.
  useLayoutEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;

    // Limpia overrides previos para que un cambio de tienda no herede colores ajenos.
    resetTenantStyles(scope);
    applyTenantStyles(
      {
        ...(primaryColor ? { primaryColor } : {}),
        ...(secondaryColor ? { secondaryColor } : {}),
        typography,
      },
      scope
    );
  }, [primaryColor, secondaryColor, typography]);

  const value = useMemo<StoreThemeTokens>(
    () => ({
      ...DEFAULT_TOKENS,
      primaryColor: primaryColor ?? DEFAULT_TOKENS.primaryColor,
      secondaryColor: secondaryColor ?? DEFAULT_TOKENS.secondaryColor,
      typography,
      logoUrl,
      isCustom: primaryColor !== null,
    }),
    [primaryColor, secondaryColor, typography, logoUrl]
  );

  return (
    <StoreThemeContext.Provider value={value}>
      <div
        ref={scopeRef}
        data-store-theme=""
        data-custom-theme={primaryColor ? '' : undefined}
        className={className}
      >
        {children}
      </div>
    </StoreThemeContext.Provider>
  );
};

const MISSING_PROVIDER = 'useStoreTheme requiere StoreThemeProvider';

/** Acceso a los valores resueltos del tema de la tienda. */
export const useStoreTheme = (): StoreThemeTokens => {
  const context = useContext(StoreThemeContext);
  if (!context) throw new Error(MISSING_PROVIDER);
  return context;
};
