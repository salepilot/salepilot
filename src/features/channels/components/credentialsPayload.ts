import type { components } from '@/shared/api';
import type { CredentialProvider } from '../channels.constants';
import type { CredentialsFormValues } from '../model/credentialsForm';

type ProviderCredentials = components['schemas']['ProviderCredentials'];

/**
 * Convierte lo escrito en el formulario al cuerpo del contrato de ese proveedor. Los campos opcionales vacíos
 * se envían como `null`. El `switch` es exhaustivo: un proveedor nuevo no compila sin su forma.
 */
export const toCredentials = (provider: CredentialProvider, values: CredentialsFormValues): ProviderCredentials => {
  switch (provider) {
    case 'siigo': {
      const { username = '', accessKey = '' } = values;
      return { username: username.trim(), accessKey };
    }
    case 'alegra': {
      const { email = '', token = '' } = values;
      return { email: email.trim(), token };
    }
    case 'servientrega':
    case 'coordinadora':
    case 'interrapidisimo': {
      const { identifier = '', secret = '', accountCode = '' } = values;
      const code = accountCode.trim();
      return { identifier: identifier.trim(), secret, accountCode: code === '' ? null : code };
    }
  }
};
