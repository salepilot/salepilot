import { SIGNUP_RESUME_STATE } from './auth.constants';

/** Estado de navegación que deja /acceso/retorno cuando Google confirmó una cuenta nueva. */
export const googleSignupResumeState = { [SIGNUP_RESUME_STATE.key]: SIGNUP_RESUME_STATE.googleDetails };

export const isGoogleSignupResume = (state: unknown): boolean =>
  typeof state === 'object' &&
  state !== null &&
  SIGNUP_RESUME_STATE.key in state &&
  state[SIGNUP_RESUME_STATE.key] === SIGNUP_RESUME_STATE.googleDetails;
