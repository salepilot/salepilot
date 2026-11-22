import { authPath, panelOrigin } from '@/shared/navigation';

/** Direcciones de acceso desde la landing: el origen del panel más la ruta de acceso (una sola fuente, R10-LS-26). */
export const landingAuthUrl = {
  login: (): string => `${panelOrigin()}${authPath.login()}`,
  signup: (): string => `${panelOrigin()}${authPath.signup()}`,
};
