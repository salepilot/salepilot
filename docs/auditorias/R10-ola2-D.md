# R10 ola 2-D: seguridad del control plane (anti-CSRF y cabeceras de producción)

Fecha: 2026-11-21. Agente 9 (DevOps y Seguridad). No se desplegó nada ni se tocó ningún hosting.

## Resultado

| Hallazgo | Estado | Archivos | Motivo |
|---|---|---|---|
| R10-CP-05 (CSRF) | corregido (servidor + cliente) | `apps/api/src/modules/controlplane/http/csrf.ts` (nuevo), `http/routes.ts`, `apps/api/src/compose/controlPlane.ts`, `apps/api/src/http/server.ts` (CORS permite `x-requested-with`), `apps/api/src/testing/harness.ts` (envía la cabecera en `/cp/*` y opción `corsOrigins`), `http/csrf.test.ts` (nuevo), `apps/admin/src/shared/api/client.ts`, `refresh.ts`, `src/test/csrf-header.test.ts` (nuevo) | Toda mutación `/cp/*` (POST/PUT/PATCH/DELETE), incluidas login, MFA, refresh y logout, exige `X-Requested-With: SalePilot-Client` y responde 403 `forbidden` ({code,message,requestId}) si falta o es otra. Además, si llega `Origin` y hay lista (`CORS_ALLOWED_ORIGINS`), debe estar en ella. GET no la exige. La comprobación vive en `http` y se antepone al guard de cada operación (también las `public`), antes de leer el cuerpo. |
| R10-CP-04 (cabeceras y CI) | corregido | `apps/admin/security/headers.ts` (HSTS + `no-store`), `security/deploy.ts`, `security/html.ts` (nuevos), `scripts/generate-deploy-headers.ts` (nuevo), `vite.config.ts` (reutiliza `inlineScriptHashes`), `package.json` (`build` genera las plantillas), `tsconfig.json`, `src/test/deploy-headers.test.ts` (nuevo), `.github/workflows/ci.yml` | `build:admin` genera `dist/_headers` (Cloudflare Pages/Netlify) y `dist/security-headers.nginx.conf` desde `securityHeaders()`. El job `test` compila el admin y la prueba lee `dist/index.html`: hash del script en línea presente en la CSP, sin `unsafe-inline`/`unsafe-eval`/`ws:`, sin `style=`; con `REQUIRE_ADMIN_DIST=1` la ausencia de `dist` falla. |
| Otros de seguridad tamaño S solo de admin | sin pendientes | n/a | El informe R10-CP no deja otro hallazgo de seguridad S fuera de CP-04/CP-05. |

## Decisiones

- Por qué cabecera personalizada y Origin juntos: la cabecera personalizada obliga a un preflight CORS que el servidor solo concede a la lista exacta (`x-requested-with` se añadió a `allowedHeaders`); `Origin` cubre navegadores que la omiten y es barato. Con lista vacía (mismo origen vía proxy) solo se exige la cabecera, porque no hay un origen propio configurado con el que comparar. Se aplica a TODAS las mutaciones `/cp/*`, no solo a las que llevan cookie: es más simple, falla cerrado y el cliente la envía siempre.
- Caché: HTML y todo lo demás `Cache-Control: no-store`; `/assets/*` (nombre con hash del contenido) `public, max-age=31536000, immutable`.

## Entrada para docs/backend/decisiones.md (sección Control Plane)

> **Anti-CSRF del Control Plane (2026-11-21, R10-CP-05).** Toda mutación `/cp/*` exige `X-Requested-With: SalePilot-Client` (403 `forbidden` con el catálogo de errores si falta) y, si llega `Origin` y `CORS_ALLOWED_ORIGINS` no está vacío, el origen debe estar en la lista. La comprobación está en `modules/controlplane/http/csrf.ts` y precede al guard de cada operación, incluidas las públicas (login, MFA, refresh). Se suma a la cookie `__Host-cp_refresh` SameSite=Strict. CORS permite la cabecera `x-requested-with`. PROPUESTA (ajustable): sin lista de orígenes solo rige la cabecera. Pendiente de contrato: declarar la cabecera como parámetro obligatorio de las operaciones POST/PUT/PATCH/DELETE de `/cp/*` en `api/openapi.yaml` (lo edita el agente del contrato; hoy solo la verifica el servidor).

## Entrada para docs/decisiones.md (cabeceras del host admin)

> **Cabeceras de producción del host admin (2026-11-21, R10-CP-04).** `securityHeaders(true)` incluye además `Strict-Transport-Security: max-age=31536000; includeSubDomains` (sin `preload`: PROPUESTA ajustable) y `Cache-Control: no-store`; `/assets/*` se cachea un año (`immutable`). `npm run build:admin` genera `dist/_headers` y `dist/security-headers.nginx.conf` desde esa única definición; no configuran ningún hosting. El CI compila el admin y verifica `dist/index.html` contra la CSP. Desplegar y publicar estas cabeceras en el hosting real requiere autorización expresa. Actualizar `docs/seguridad-front.md` §5 (cabecera obligatoria ya implementada) y §6 (HSTS, `no-store`, plantillas).

## Pendientes

- Declarar la cabecera en `api/openapi.yaml` (contrato ajeno a esta ola).
- Aplicar las plantillas en el hosting real: requiere autorización expresa.
- Pruebas HTTP del API (`csrf.test.ts` y las existentes de controlplane) NO ejecutadas con éxito: la base de pruebas (TEST_MONGODB_URI) está llena (`already using 500 collections of 500`, bases `pagos_*` huérfanas). Liberarla implica borrar datos y requiere autorización expresa. Tras limpiarla: `cd apps/api && npx vitest run src/modules/controlplane`. `tsc` y `eslint` del API pasan.
