/** Estado en memoria de la verificación en dos pasos simulada. Nada se guarda en el navegador. */
export const MOCK_TOTP_CODE = '123456';
export const MOCK_RECOVERY_CODES = ['AAAAA-BBBB2', 'CCCCC-DDDD3', 'EEEEE-FFFF4', 'GGGGG-HHHH5', 'IIIII-JJJJ6', 'KKKKK-LLLL7', 'MMMMM-NNNN2', 'OOOOO-PPPP3', 'QQQQQ-RRRR4', 'SSSSS-TTTT5'];

interface MockMfa<User> {
  enabledAt: string | null;
  recoveryCodes: string[];
  hasPendingSetup: boolean;
  /** Persona que pasó el primer factor y espera el segundo (hace de cookie del reto). */
  challengeUser: User | null;
  attempts: number;
}

export const createMockMfa = <User>(): MockMfa<User> => ({ enabledAt: null, recoveryCodes: [], hasPendingSetup: false, challengeUser: null, attempts: 0 });
