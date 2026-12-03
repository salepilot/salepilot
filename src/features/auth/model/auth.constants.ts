import { PANEL_ROUTE } from '@/shared/navigation';
/** Eventos de analítica del flujo de registro. */
export const AUTH_EVENTS = { signupStarted: 'signup_started', signupCompleted: 'signup_completed' } as const;

/** Atributo rel de los enlaces que se abren en otra pestaña. */
export const EXTERNAL_LINK_REL = 'noopener noreferrer';

/** Claves de texto de cada paso del registro. */
export const SIGNUP_STEP_TEXT = {
  email: { title: 'auth.signup.emailTitle', subtitle: null },
  code: { title: 'auth.signup.codeTitle', subtitle: null },
  details: { title: 'auth.signup.detailsTitle', subtitle: 'auth.signup.detailsSubtitle' },
} as const;

/** Con una invitación el paso 3 no habla de «negocio»: no se crea uno. */
export const INVITATION_DETAILS_TEXT = { title: 'auth.invitation.detailsTitle', subtitle: 'auth.invitation.detailsSubtitle' } as const;

/** Formato MIME del portapapeles y valor de autocorrección apagada. */
export const CLIPBOARD_TEXT_FORMAT = 'text';
export const AUTOCORRECT_OFF = 'off';

/** Acción del captcha al pedir un código de acceso. */
export const LOGIN_ACTION = 'login';

/** Claves de texto de cada paso del acceso. */
export const LOGIN_STEP_TEXT = {
  email: { title: 'auth.loginTitle', subtitle: null },
  password: { title: 'auth.access.passwordTitle', subtitle: 'auth.access.passwordSubtitle' },
  code: { title: 'auth.signup.codeTitle', subtitle: 'auth.access.codeSubtitle' },
  mfa: { title: 'auth.twoFactor.title', subtitle: null },
} as const;

/** Marca de navegación para retomar el registro en el paso 3 tras Google. */
export const SIGNUP_RESUME_STATE = { key: 'signupResume', googleDetails: 'google_details' } as const;

/** Parámetros de la URL de retorno de Google (catálogo cerrado del contrato, sección 6). */
export const RETURN_PARAMS = { status: 'status', reason: 'reason' } as const;

/** Acción del captcha al pedir la recuperación de contraseña. */
export const FORGOT_PASSWORD_ACTION = 'forgot_password';

/** Claves de texto de cada paso de la recuperación. */
export const RECOVER_STEP_TEXT = {
  email: { title: 'auth.forgotPasswordTitle', subtitle: 'auth.forgotPasswordInstructions' },
  code: { title: 'auth.recover.codeTitle', subtitle: 'auth.recover.codeSubtitle' },
  password: { title: 'auth.resetPasswordTitle', subtitle: 'auth.resetPasswordInstructions' },
} as const;

/** Ruta absoluta de «Métodos de acceso»; el contrato la fija como único returnTo de la vinculación con Google. */
export const ACCESS_METHODS_PATH = `/${PANEL_ROUTE.accessMethods}` as const;

/** Estado de navegación que deja /acceso/retorno al volver de vincular Google. */
export const IDENTITY_LINKED_STATE = { key: 'identityLinked', value: true } as const;

/** Acción del captcha al pedir el código para poner una contraseña. */
export const SET_PASSWORD_ACTION = 'set_password';
/** Acción del captcha invisible al pedir el código de reautenticación (cuenta sin contraseña). */
export const REAUTH_ACTION = 'reauth';

/** Protocolo permitido para la URL de autorización del proveedor. */
export const PROVIDER_URL_PROTOCOL = 'https:';

/** Con mocks activos el "proveedor" vive en esta misma app: ninguna petición sale a la red. */
export const MOCK_GOOGLE_START_PATH = '/auth/google/start';
export const GOOGLE_INTENT_PARAM = 'intent';
export const JSON_ACCEPT = 'application/json';
