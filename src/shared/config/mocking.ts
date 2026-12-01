/**
 * Regla única de los mocks (MSW), compartida por el build (`vite.config.ts`) y el runtime (`env.ts`).
 * En un build de producción nunca hay mocks, diga lo que diga `VITE_API_MOCKING`: llevan un servidor, un captcha y
 * unas passkeys simulados. En los demás modos están activos salvo que se pida `false`.
 * Sin dependencias del navegador ni de Node: la importan los dos lados.
 */
export const resolveApiMocking = (value: string | undefined, mode: string): boolean =>
  mode !== 'production' && (value === undefined || value === '' || value === 'true');
