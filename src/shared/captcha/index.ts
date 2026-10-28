/**
 * Puerto Captcha no interactivo (WCAG 2.2 · 3.3.8 - Sin acertijos cognitivos)
 * Cloudflare Turnstile en modo invisible (el mismo que valida el backend) o un adaptador simulado
 * solo para desarrollo y pruebas. Sin clave y sin mocks, el captcha falla: nunca se inventa un token.
 */

const SERVER_ERROR = 'captcha_unavailable_on_server';
const VERIFY_ERROR = 'captcha_verification_failed';
const NOT_CONFIGURED_ERROR = 'captcha_not_configured';
const SCRIPT_ERROR = 'captcha_script_failed';
const TIMEOUT_ERROR = 'captcha_timeout';
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TRUSTED_TYPES_POLICY = 'salepilot-captcha';
const EXECUTE_TIMEOUT_MS = 15000;

export interface CaptchaVerifyResult {
  success: boolean;
  token?: string;
  error?: string;
}

export interface CaptchaAdapter {
  execute(action?: string): Promise<CaptchaVerifyResult>;
}

interface TurnstileRenderOptions {
  sitekey: string;
  action: string;
  execution: 'execute';
  appearance: 'interaction-only';
  callback: (token: string) => void;
  'error-callback': () => void;
  'timeout-callback': () => void;
  'expired-callback': () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  execute: (container: HTMLElement) => void;
  remove: (widgetId: string) => void;
}

interface TrustedTypesFactory {
  createPolicy: (name: string, rules: { createScriptURL: (input: string) => string }) => { createScriptURL: (input: string) => string };
}

const isTurnstileApi = (value: unknown): value is TurnstileApi =>
  typeof value === 'object' && value !== null && 'render' in value && 'execute' in value && 'remove' in value;

const isTrustedTypesFactory = (value: unknown): value is TrustedTypesFactory =>
  typeof value === 'object' && value !== null && 'createPolicy' in value && typeof value.createPolicy === 'function';

const readTurnstile = (): TurnstileApi | null => {
  const candidate: unknown = Reflect.get(window, 'turnstile');
  return isTurnstileApi(candidate) ? candidate : null;
};

const scriptUrlForDom = (): string => {
  const factory: unknown = Reflect.get(window, 'trustedTypes');
  if (!isTrustedTypesFactory(factory)) return SCRIPT_URL;
  const policy = factory.createPolicy(TRUSTED_TYPES_POLICY, {
    createScriptURL: (input) => {
      if (input !== SCRIPT_URL) throw new Error(SCRIPT_ERROR);
      return input;
    },
  });
  return policy.createScriptURL(SCRIPT_URL);
};

let scriptPromise: Promise<TurnstileApi> | null = null;

const loadTurnstile = (): Promise<TurnstileApi> => {
  const ready = readTurnstile();
  if (ready) return Promise.resolve(ready);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.async = true;
    script.onload = () => {
      const api = readTurnstile();
      if (api) resolve(api);
      else reject(new Error(SCRIPT_ERROR));
    };
    script.onerror = () => reject(new Error(SCRIPT_ERROR));
    // Con Trusted Types activo el navegador solo acepta la URL que sale de la política.
    script.src = scriptUrlForDom();
    document.head.appendChild(script);
  }).catch((err: unknown) => {
    scriptPromise = null;
    throw err;
  });
  return scriptPromise;
};

class MockCaptchaAdapter implements CaptchaAdapter {
  async execute(action = 'signup'): Promise<CaptchaVerifyResult> {
    return {
      success: true,
      token: `mock_captcha_token_${action}_${Date.now()}`,
    };
  }
}

/** Sin clave pública y sin mocks: el captcha no se puede resolver y el formulario muestra el error. */
class UnavailableCaptchaAdapter implements CaptchaAdapter {
  async execute(): Promise<CaptchaVerifyResult> {
    return { success: false, error: NOT_CONFIGURED_ERROR };
  }
}

class TurnstileCaptchaAdapter implements CaptchaAdapter {
  private siteKey: string;

  constructor(siteKey: string) {
    this.siteKey = siteKey;
  }

  async execute(action = 'signup'): Promise<CaptchaVerifyResult> {
    if (typeof window === 'undefined') {
      return { success: false, error: SERVER_ERROR };
    }

    try {
      const api = await loadTurnstile();
      const token = await this.solve(api, action);
      return { success: true, token };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : VERIFY_ERROR;
      return { success: false, error: message };
    }
  }

  private solve(api: TurnstileApi, action: string): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const container = document.createElement('div');
      document.body.appendChild(container);
      let widgetId = '';
      const finish = (outcome: () => void) => {
        window.clearTimeout(timer);
        if (widgetId) api.remove(widgetId);
        container.remove();
        outcome();
      };
      const timer = window.setTimeout(() => finish(() => reject(new Error(TIMEOUT_ERROR))), EXECUTE_TIMEOUT_MS);

      try {
        widgetId = api.render(container, {
          sitekey: this.siteKey,
          action,
          execution: 'execute',
          appearance: 'interaction-only',
          callback: (token) => finish(() => resolve(token)),
          'error-callback': () => finish(() => reject(new Error(VERIFY_ERROR))),
          'timeout-callback': () => finish(() => reject(new Error(TIMEOUT_ERROR))),
          'expired-callback': () => finish(() => reject(new Error(TIMEOUT_ERROR))),
        });
        api.execute(container);
      } catch (err: unknown) {
        finish(() => reject(err instanceof Error ? err : new Error(VERIFY_ERROR)));
      }
    });
  }
}

let activeAdapter: CaptchaAdapter = new MockCaptchaAdapter();

export function setCaptchaAdapter(adapter: CaptchaAdapter): void {
  activeAdapter = adapter;
}

/** Con clave usa Turnstile; sin clave usa el simulado solo si `allowMock` (desarrollo y pruebas). */
export function initCaptcha(siteKey?: string, allowMock = true): void {
  if (siteKey) {
    activeAdapter = new TurnstileCaptchaAdapter(siteKey);
  } else {
    activeAdapter = allowMock ? new MockCaptchaAdapter() : new UnavailableCaptchaAdapter();
  }
}

export async function executeInvisibleCaptcha(action = 'signup'): Promise<CaptchaVerifyResult> {
  return activeAdapter.execute(action);
}
