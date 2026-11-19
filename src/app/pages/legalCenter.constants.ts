import type { TranslationKey } from '@/shared/i18n';
import type { IconName } from '@/shared/ui';
import { SUPPORTED_SALES_COUNTRIES, type SalesCountry } from '@/shared/commerce/legal';

/**
 * Centro legal público (conjunto A, ver docs/legal/README.md): países con matriz normativa y los
 * enlaces oficiales de cada uno. Los países salen de `SUPPORTED_SALES_COUNTRIES`, la misma lista que
 * valida las tiendas, para que la pantalla no declare un mercado que el sistema no reconoce.
 *
 * PROPUESTA (ajustable): solo se enlaza al sitio principal de cada autoridad (sin rutas profundas, que
 * cambian con frecuencia). Cada fila se revisa con el asesor legal antes de publicar un cambio.
 */

export interface LegalCountryLink {
  labelKey: TranslationKey;
  url: string;
  icon: IconName;
}

export interface LegalCountry {
  code: SalesCountry;
  nameKey: TranslationKey;
  /** Normas de consumo y de datos personales del país (texto del catálogo i18n). */
  lawsKey: TranslationKey;
  links: ReadonlyArray<LegalCountryLink>;
}

const COUNTRY_DEFINITIONS: Record<SalesCountry, Omit<LegalCountry, 'code'>> = {
  CO: {
    nameKey: 'legalCenter.countries.CO.name',
    lawsKey: 'legalCenter.countries.CO.laws',
    links: [{ labelKey: 'legalCenter.countries.CO.authority', url: 'https://www.sic.gov.co', icon: 'Landmark' }],
  },
  MX: {
    nameKey: 'legalCenter.countries.MX.name',
    lawsKey: 'legalCenter.countries.MX.laws',
    links: [{ labelKey: 'legalCenter.countries.MX.authority', url: 'https://www.gob.mx/profeco', icon: 'Landmark' }],
  },
  CL: {
    nameKey: 'legalCenter.countries.CL.name',
    lawsKey: 'legalCenter.countries.CL.laws',
    links: [{ labelKey: 'legalCenter.countries.CL.authority', url: 'https://www.sernac.cl', icon: 'Landmark' }],
  },
  PE: {
    nameKey: 'legalCenter.countries.PE.name',
    lawsKey: 'legalCenter.countries.PE.laws',
    links: [{ labelKey: 'legalCenter.countries.PE.authority', url: 'https://www.indecopi.gob.pe', icon: 'Landmark' }],
  },
  AR: {
    nameKey: 'legalCenter.countries.AR.name',
    lawsKey: 'legalCenter.countries.AR.laws',
    links: [
      {
        labelKey: 'legalCenter.countries.AR.authority',
        url: 'https://www.argentina.gob.ar/produccion/defensadelconsumidor',
        icon: 'Landmark',
      },
    ],
  },
  EC: {
    nameKey: 'legalCenter.countries.EC.name',
    lawsKey: 'legalCenter.countries.EC.laws',
    links: [{ labelKey: 'legalCenter.countries.EC.authority', url: 'https://www.dpe.gob.ec', icon: 'Landmark' }],
  },
};

export const LEGAL_COUNTRIES: ReadonlyArray<LegalCountry> = SUPPORTED_SALES_COUNTRIES.map((code) => ({
  code,
  ...COUNTRY_DEFINITIONS[code],
}));
