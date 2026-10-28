/** Eventos de analítica del flujo de registro. */
export const AUTH_EVENTS = { signupStarted: 'signup_started', signupCompleted: 'signup_completed' } as const;

/** Atributo rel de los enlaces que se abren en otra pestaña. */
export const EXTERNAL_LINK_REL = 'noopener noreferrer';

/** Claves de texto de cada paso del registro. */
export const SIGNUP_STEP_TEXT = {
  email: { title: 'auth.signup.emailTitle', subtitle: 'auth.signup.emailSubtitle' },
  code: { title: 'auth.signup.codeTitle', subtitle: null },
  details: { title: 'auth.signup.detailsTitle', subtitle: 'auth.signup.detailsSubtitle' },
} as const;

/** Formato MIME del portapapeles y valor de autocorrección apagada. */
export const CLIPBOARD_TEXT_FORMAT = 'text';
export const AUTOCORRECT_OFF = 'off';
