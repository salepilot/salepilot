# OC4: Registro, bienvenida y onboarding (O3, sprint A)

## Auditoría
- **Diagnóstico general:** Requiere optimización. El registro es lineal y seguro (código antes de la cuenta, términos sin preseleccionar), pero había rutas duplicadas y pérdida de contexto.
- **Puntos de fricción:** dos `OnboardingPage` (el de `app` solo reexportaba) y un `SignupPage` muerto que encadenaba `/signup` → `/register` → `/signup`; el pie del registro repetía «¿Ya tienes una cuenta registrada? ¿Ya tienes cuenta? Inicia sesión»; el paso 3 no mostraba el correo verificado ni dejaba corregirlo sin salir; «qué vendes» aceptaba 121 caracteres y fallaba al enviar; la guía se veía con roles a los que el servidor no les da el progreso.
- **Propuesta de mejora (implementada):** se eliminan los wrappers y el router importa la feature; pie con «Inicia sesión»; correo verificado visible con «Cambiar correo» que vuelve al paso 1; `maxLength` 120 en el campo; guardia de rol para la guía con estado sin permiso y salida al panel.

## Qué se hizo
- La duplicación de `OnboardingPage` y el redirect muerto de `SignupPage` desaparecen. El flujo de registro conserva código, captcha y términos; no se toca login ni el envío de códigos (tarea C4).

## Archivos clave
- `src/app/App.tsx`, `src/app/pages/index.ts`; `src/features/auth/pages/Register.tsx`, `components/SignupDetailsStep.tsx`; `src/features/onboarding/pages/{OnboardingPage,WelcomePage}.tsx`; `src/shared/i18n/locales/es-CO.ts`; `src/test/onboarding-audit.test.tsx`.

## Deuda pendiente
- El checklist sigue permitiendo marcar pasos a mano porque el contrato expone `PATCH /onboarding/steps`; si producto quiere activación solo automática, es cambio de contrato.
- Cambiar el correo en el paso 3 obliga a reescribir los datos del negocio (no se persisten en el navegador, por diseño).
- `typecheck`/`lint` globales siguen bloqueados por los iconos retirados del HEAD; los archivos tocados pasan ESLint y typecheck.

## Comandos para verificar
- `npx vitest run src/test/onboarding-audit.test.tsx src/test/session12b-onboarding.test.tsx src/test/auth-onboarding.test.tsx src/test/router-guards.test.tsx` (56 en verde).
- `$env:PORT='3210'; npx playwright test e2e/responsive-panel.spec.ts --project=chromium-desktop -g "360 px|768 px"` (2/2).
- `npx eslint "src/features/onboarding/**/*.{ts,tsx}" "src/features/auth/pages/Register.tsx" "src/features/auth/components/SignupDetailsStep.tsx" --max-warnings 0`.

## Decisiones nuevas
- 2026-10-30, las páginas de `app/pages` no reexportan features: el router importa la feature directamente; se elimina el `SignupPage` muerto.
- 2026-10-30, la guía de activación se limita en el front a propietario/administración; el servidor sigue siendo la fuente de verdad.
