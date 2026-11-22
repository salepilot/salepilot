/**
 * Escenarios de los mocks del Control Plane (solo desarrollo). Se eligen con `?mock=a,b` en la URL de la app
 * (se leen una vez al arrancar el worker; no se guardan en ningún almacenamiento del navegador).
 *   rate-limit   login y código responden 429 con Retry-After
 *   offline      las peticiones fallan como si no hubiera red
 *   mfa-wrong    todo código TOTP se rechaza (401)
 *   unauthorized login y refresh responden 401
 *   revoked      el refresh responde 401 (sesión revocada)
 *   short-token  el access token dura 75 s para probar la renovación (60 s antes de vencer)
 *   server-error las peticiones responden 500 con requestId
 *   empty        el dashboard no tiene actividad y el listado de negocios está vacío (la ficha responde 404)
 *   forbidden    el dashboard, los negocios y las cuentas responden 403
 *   slow         el dashboard, los negocios y las cuentas tardan 2,5 s (para ver el esqueleto y la recarga)
 *   conflict     suspender o reactivar responde 409 (estado cambiado); restablecer el segundo factor, 409 last_super_admin
 *   scoped       la cuenta está limitada a 3 negocios: el listado solo trae esos y los demás responden 403
 *   mfa-enroll   el login responde `mfaStatus: enroll` (cuenta sin TOTP con la ventana de alta abierta); en Cuentas, soporte sale con el alta abierta
 *   recovery-low el acceso con código responde `recoveryCodesRemaining: 2` (aviso de pocos códigos); en Cuentas, operaciones tiene 2
 *             (también en flags: guardar responde 409 version_conflict; en usuarios: cambiar el rol responde 409 last_owner)
 * `rate-limit` también responde 429 con Retry-After en los negocios (con la sesión ya restaurada).
 */
export const SCENARIO_NAMES = ['rate-limit', 'offline', 'mfa-wrong', 'unauthorized', 'revoked', 'short-token', 'server-error', 'empty', 'forbidden', 'slow', 'conflict', 'scoped', 'mfa-enroll', 'recovery-low'] as const;
export type ScenarioName = (typeof SCENARIO_NAMES)[number];

const active = new Set<ScenarioName>();

const isScenario = (value: string): value is ScenarioName => SCENARIO_NAMES.some((name) => name === value);

export const setScenarios = (raw: string | null | undefined): void => {
  active.clear();
  for (const part of (raw ?? '').split(',')) {
    const name = part.trim();
    if (isScenario(name)) active.add(name);
  }
};

export const hasScenario = (name: ScenarioName): boolean => active.has(name);
