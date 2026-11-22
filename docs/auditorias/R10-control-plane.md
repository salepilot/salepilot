# R10 · Auditoría estática de patrones de pantalla: control-plane

Fecha: 2026-11-21. Agentes: 9 (DevOps y Seguridad) con apoyo del 5 (Arquitecto Frontend). Método: lectura de código, sin navegador, sin pruebas, sin cambios al repositorio.
Rutas relativas a la raíz del repo. Los números de línea son del archivo citado.

## Diagnóstico General

**Requiere Optimización.** La base es sólida: token solo en memoria, refresh con candado entre pestañas, `x-cp-permission` decidido por el servidor, motivo obligatorio e idempotencia en suspender/reactivar, esqueletos en UN `role="status"`, `h1` con foco, `document.title` por ruta, errores con `requestId`, estados 403/404/error/vacío y URL como estado del listado. Los problemas reales son:
- cinco superficies de fase futura visibles en producción, con el flujo de cuentas y auditoría inexistente;
- MFA sin alta ni recuperación;
- la inactividad de una pestaña cierra la sesión de las demás;
- cabeceras de producción sin artefacto desplegable ni verificación en CI;
- unos 15 duplicados entre `apps/admin/src/shared` y `src/shared` que deberían vivir en `packages/ui`.

Conteo: 2 altas, 10 medias, 11 bajas.

## Alcance revisado

Leído:
- `apps/admin`: `src/app` (App, guards, shell, navegación, páginas), `features/auth`, `features/dashboard`, `features/tenants`, `shared/{api,ui,hooks,i18n,theme,config}`, `security/headers.ts`, `vite.config.ts`, `index.html`, `main.tsx`, `CLAUDE.md`.
- `packages/ui`: `index.ts`, `PageHeader`, `IconButton`, `Skeleton`, `responsive.constants`.
- `packages/auth-rbac`: `permissions.ts`, `policy.ts`.
- `docs/decisiones.md` (1B, 1C, 1F, registro del Control Plane), `docs/backend/decisiones.md` (sección Control Plane), `docs/seguridad-front.md` §5 y §6, `.github/workflows/ci.yml`.
- Los 7 archivos de `apps/admin/src/test`.

**NO COMPROBADO** (no hay navegador ni se corrieron pruebas):
- Recorrido a 360, 640, 768, 1024, 1280 y 1536 px, y el pulsado de cada control.
- Contraste AA en claro y oscuro (texto 11 px de los ejes, insignias, tokens `--chart-*`).
- Medición real de áreas táctiles de 44×44 y orden de tabulación.
- Comportamiento del servidor: CSRF/Origin en `/cp/auth/refresh`, respuesta de login con `mfaEnabled=false`, cabeceras realmente servidas en `admin.salepilot.co`, `require-trusted-types-for 'script'` sobre el bundle compilado.
- Lectores de pantalla (anuncios reales de `aria-live`).
- Divergencia exacta entre las copias del admin y las del panel, más allá del tamaño de archivo.

## Puntos de Fricción Detectados

1. **Alta.** El menú, los atajos y las rutas muestran 7 de 9 secciones que son «Disponible próximamente» (Usuarios, Flags, Pruebas, Laboratorio UI, Design admin, Auditoría, Cuentas). Gestionar cuentas y ver la auditoría no existen en el front.
2. **Alta.** El inicio de sesión no tiene alta de MFA ni camino de recuperación: el paso 2 solo ofrece «Cambiar de cuenta».
3. **Media.** Un cierre por inactividad en una pestaña expulsa a las demás, aunque se estén usando. Si había un diálogo de suspensión con motivo escrito, se pierde.
4. **Media.** Las cabeceras de producción no tienen artefacto desplegable ni verificación en CI. Faltan HSTS y `Cache-Control: no-store`.
5. **Media.** Los POST con cookie (refresh y logout) no envían la cabecera anti-CSRF que exige `docs/seguridad-front.md` §5.
6. **Media.** Los componentes y utilidades duplicados entre las dos apps divergirán.
7. **Media.** Los tres hooks de datos hechos a mano repiten el mismo patrón.
8. **Media.** Los negocios no se pueden ordenar por debajo de `xl` (vista de tarjetas).
9. **Media.** El filtro por negocio del dashboard pide pegar un id opaco que la UI no muestra.
10. **Media.** Tras suspender o reactivar, el foco se pierde: el botón que abrió el diálogo desaparece.
11. **Media.** Las fechas del listado salen en UTC y las de la ficha en Bogotá.
12. **Media.** Huecos de prueba en inactividad, refresh/401, caducidad del reto MFA, offline, gráficas y cabeceras.
13. **Baja.** Ruido y accesibilidad menor (ver matriz, R10-CP-13 a 23).

## Matriz de evidencia

| ID | Criterio | archivo:línea | Severidad | Corrección propuesta | Tamaño | Estado |
|---|---|---|---|---|---|---|
| R10-CP-01 | 8 / regla «Modo desarrollo» de CLAUDE.md: nada de fase futura fuera de desarrollo | `apps/admin/src/app/router/routes.constants.ts:44-54` (9 secciones, 7 sin pantalla); `apps/admin/src/app/App.tsx:42` (todo lo que no es dashboard o negocios cae en `ComingSoonPage`); `apps/admin/src/app/pages/ComingSoonPage.tsx:8`; `apps/admin/src/shared/config/env.ts:4` (`isDevelopmentMode` ya existe) | alta | Añadir `phase: 'ready' \| 'future'` a `CpSection`; filtrar `future` con `isDevelopmentMode` en `useVisibleSections`, atajos y rutas. En desarrollo, marcar «Solo desarrollo». | S | corregido: el foco pasa al `h1` tras la acción (`TenantDetailPage.tsx`) y `Dialog.tsx` no enfoca un disparador desmontado |
| R10-CP-02 | 2 linealidad / 8 flujo de acceso: callejón sin salida | `apps/admin/src/features/auth/components/MfaStep.tsx:75` (solo hint) y `:112` (único retorno, «Cambiar de cuenta»); sin pantalla de alta TOTP en `apps/admin/src` ni en `packages/contract`; `apps/api/src/modules/controlplane/application/authUseCases.ts:54` (`mfaEnabled = totpSecretEnc !== null`) | alta | Contrato y UI para alta de TOTP (QR/secreto, confirmar con un código) y recuperación (códigos de un solo uso o restablecimiento por SUPER_ADMIN). Mientras tanto, texto de ayuda en el paso 2 con el canal de soporte. **Comportamiento del servidor con `mfaEnabled=false`: NO COMPROBADO.** | L | parcial: servidor y contrato corregidos el 2026-11-22 (`cpAuthMfaEnrollStart`, `cpAuthMfaEnrollConfirm`, `cpAuthRecoveryCodesRegenerate`, `cpAccountMfaReset`, códigos de recuperación en `cpAuthMfaVerify`, script `cp:reset-mfa`; `mfaEnabled=false` sin ventana: 401 genérico, comprobado en `mfa.test.ts`). Pendiente: pantallas de alta, códigos y reset en `apps/admin` |
| R10-CP-03 | 2 prevención de errores / resiliencia | `apps/admin/src/features/auth/session/sessionStore.ts:138-153` (la actividad es solo de esta pestaña; al vencer, `signOutWith('inactivity')`) y `:128` (`announce('signed-out')` cierra las otras pestañas) | media | Emitir por `BroadcastChannel` una señal `activity` sin datos; la pestaña que vence consulta si hubo actividad ajena antes de cerrar. | M | parcial: pruebas nuevas de inactividad, señal entre pestañas, caducidad del reto MFA y sin conexión (listado, ficha y panel) en `src/test/session-resilience.test.tsx`. Pendiente: reintento tras 401, `TrendChart`/`niceMax`, `ThemeContext`, `MobileNav`, axe/e2e a 6 anchos y CSP compilada |
| R10-CP-04 | Seguridad: cabeceras de producción | `apps/admin/security/headers.ts:36-43` (sin `Strict-Transport-Security` ni `Cache-Control: no-store`); `docs/seguridad-front.md:119` («el servidor web o el CDN deben enviar…») sin ningún artefacto en el repo; `.github/workflows/ci.yml:67-68` (solo cobertura; no ejecuta `build:admin`) | media | Añadir HSTS y `no-store` al HTML. Generar una plantilla de despliegue (`_headers`/nginx) desde `securityHeaders()`. Añadir `build:admin` a CI con una prueba que lea `dist/index.html` y compruebe el hash del script en línea. | M | corregido: `min-h-11` en `Table.tsx` |
| R10-CP-05 | Seguridad: CSRF | `apps/admin/src/shared/api/refresh.ts:46-50` (POST con cookie, solo `Accept`); `apps/admin/src/shared/api/client.ts:23` (`credentials: 'include'`, sin cabecera personalizada); `docs/seguridad-front.md:106` (exige cabecera personalizada). Mitigado por cookie `__Host-` + SameSite=Strict. **Validación de Origin en el servidor: NO COMPROBADO.** | media | Enviar `X-Requested-With: SalePilot-Client` en login, MFA, refresh y logout, y exigirla en `apps/api/src/modules/controlplane/http/routes.ts`. | S | corregido: `forbidden.emptyTitle` (`ForbiddenPage.tsx`) (parte de R10-CP-06; toca `packages/ui`) |
| R10-CP-06 | 5 reutilización: duplicados admin ↔ panel | Copias en `apps/admin/src/shared/ui` frente a `src/shared/ui`: `Dialog.tsx` (81 / 133 líneas), `ErrorState.tsx` (59 / 71), `DetailHeader.tsx` (58 / 78), `ListToolbar.tsx` (21 / 29), `Pagination.tsx` (38 / 80), `Table.tsx` con `SortableTableHead` (75 / 150), `LoadingRegion`, `selectClasses.ts`, `MetricCard` (`features/dashboard/components/MetricCard.tsx`) frente a `StatCard`, `RoleBadge` frente a `Badge`. También `shared/hooks/{useMediaQuery,useOnlineStatus,useDismiss,usePageTitle}.ts`, `shared/api/errors.ts` (`ApiError`, `classifyError`), `shared/i18n/formatters.ts` (`toMetricNumber`, `formatNumber`) y `shared/theme/ThemeContext.tsx`. Ya hay 2 apps consumidoras: se cumple la regla de 1F. `docs/decisiones.md` (fase 3) dejó fuera `Spinner` y `ErrorState` por depender de i18n y `ApiError`. | media | Mover a `packages/ui` las piezas con texto inyectado por props (`ErrorState`, `Dialog`, `ListToolbar`, `Pagination`, `DetailHeader`, `Table`, `LoadingRegion`, `StatCard`). Mover a un paquete compartido `ApiError`/`classifyError` y los formateadores. Registrar en `docs/decisiones.md` y en el catálogo `/ui`. | L | corregido: el estado sr-only de `TenantsPage.tsx` solo anuncia «Actualizando» |
| R10-CP-07 | 5 reutilización / arquitectura | `apps/admin/src/features/tenants/hooks/useTenantsList.ts:26`, `features/dashboard/hooks/useOverview.ts:29`, `features/tenants/hooks/useTenant.ts:28`: tres copias del mismo patrón (`key`/`tick`/`settled`/`AbortController`). El panel usa `src/shared/api/QueryProvider.tsx`. | media | Extraer un `useCpQuery(key, fetcher, enabled)` en `apps/admin/src/shared/api` (o adoptar TanStack Query como el panel). | M | corregido: `tenants.tableLabel` en `TenantsTable.tsx` |
| R10-CP-08 | 1 clics / 3 divulgación | `apps/admin/src/features/tenants/components/TenantsTable.tsx:43-56` (orden solo en cabeceras); `apps/admin/src/features/tenants/pages/TenantsPage.tsx:92` (tarjetas por debajo de `xl`); `apps/admin/src/features/tenants/components/TenantsFilters.tsx:57-70` (sin selector de orden) | media | Añadir un selector de orden (campo y dirección) en `TenantsFilters` o `ListToolbar` visible mientras no hay tabla. | S | corregido: el `IconButton` redundante queda con `tabIndex={-1}` (`TenantsTable.tsx`, `TenantCards.tsx`) |
| R10-CP-09 | 1 redundancia de datos / 8 flujo de métricas | `apps/admin/src/features/dashboard/components/DashboardFilters.tsx:116` (texto libre `maxLength=64` con un id opaco); `apps/admin/src/features/tenants/pages/TenantDetailPage.tsx:157-160` (la ficha muestra slug, no el id) | media | Enlace «Ver métricas de este negocio» en la ficha hacia `/panel?tenantId=…`, o combobox con búsqueda sobre `/cp/tenants?q=`. | M | corregido: `<main>` en el esqueleto de `AccessPage.tsx` |
| R10-CP-10 | 2 / accesibilidad (foco) | `apps/admin/src/shared/ui/Dialog.tsx:33-36` (devuelve el foco al `trigger`); `apps/admin/src/features/tenants/pages/TenantDetailPage.tsx:51-56` (`apply` en `onDone`) y `:91-103` (el botón Suspender se sustituye por Reactivar): el elemento ya no existe y el foco cae al `body` | media | Tras `onDone`, enfocar el `h1` (`headingRef`) o el nuevo botón de acción; el aviso `role="status"` sigue anunciando el éxito. | S | corregido: `useDismiss` devuelve el foco al disparador con Escape (`AccountMenu.tsx`, `MobileNav.tsx`) |
| R10-CP-11 | Formatos (America/Bogota) | `apps/admin/src/features/tenants/components/TenantsTable.tsx:84` y `TenantCards.tsx:64` (`createdAt.slice(0,10)` con `CALENDAR_TIME_ZONE='UTC'`, `shared/i18n/format.constants.ts:8`) frente a `TenantDetailPage.tsx:157` (`formatDateTime`, Bogotá): el mismo negocio puede mostrar un día distinto | media | Usar `formatDateTime(createdAt, { timeStyle: undefined })` en el listado y las tarjetas. | S | corregido: `nowMs()` en `useOverview.ts` |
| R10-CP-12 | 9 pruebas | `apps/admin/src/test/*`. Sin prueba de: inactividad y `InactivityDialog` (`sessionStore.ts`); reintento tras 401 y señales entre pestañas (`client.ts`, `refresh.ts`); caducidad del reto MFA a 5 min (`MfaStep.tsx:41-45`); offline en listado, ficha y dashboard (solo `access-flow.test.tsx:150`); `TrendChart`/`niceMax`/orden de `ChartTable`; `ThemeContext`; `MobileNav`; flujo de éxito de reactivar; axe/e2e a 6 anchos; salida compilada con la CSP. | media | Añadir pruebas por flujo (inicio con MFA, suspender/reactivar, métricas, cuentas cuando exista). Las de inactividad y 401-retry primero. | L | parcial: `text-xs` (12 px) en `TrendChart.tsx`; el contraste 4,5:1 sigue NO COMPROBADO (sin navegador) |
| R10-CP-13 | 2 / accesibilidad (destino de toque) | `apps/admin/src/shared/ui/Table.tsx:56` (`min-h-6`, 24 px, en las cabeceras ordenables); regla de 44×44 en `CLAUDE.md` raíz. Cumple 2.5.8 (24 px) pero no la regla del repo. | baja | `min-h-11` en el botón de la cabecera (ya lo hace `ChartTable.tsx`). | S | parcial: se quitó el `role="status"` del banner (`EnvironmentBanner.tsx`); `RoleBadge` con `Badge` de `packages/ui` queda corregido: `routes.constants.ts` (`phase`, `isSectionAvailable`), `App.tsx`, `useVisibleSections.ts`, `SidebarNav.tsx`, `MobileNav.tsx`, `HomePage.tsx`, `ComingSoonPage.tsx`, `shared/ui/DevOnlyBadge.tsx`. Fuera de desarrollo las 7 secciones no existen (menú, atajos y 404 por URL); en desarrollo salen desactivadas y rotuladas «Solo desarrollo» (transversal) |
| R10-CP-14 | 5 reutilización | `apps/admin/src/features/tenants/components/TenantTransitionDialog.tsx:11` (`TEXTAREA_CLASSES` frente al átomo `src/shared/ui/atoms/Textarea.tsx`); `features/dashboard/components/OverviewContent.tsx:77` (grupo de botones `aria-pressed` frente a `SegmentedControl`); `shared/ui/selectClasses.ts` frente al átomo `Select` | baja | Promover `Textarea`, `Select` y `SegmentedControl` a `packages/ui` y sustituir (parte de R10-CP-06). | M | parcial: ayuda en el paso 2 (`access.mfaHelp`, `MfaStep.tsx`). **Pendiente (servidor/contrato)**: alta de TOTP (`POST /cp/auth/mfa/enroll` con secreto y `otpauth://`, y `POST /cp/auth/mfa/enroll/confirm` con un código) y recuperación (códigos de un solo uso o `POST /cp/accounts/{id}/mfa/reset` solo para SUPER_ADMIN, auditado). El front no inventa el flujo |
| R10-CP-15 | 1F encabezados y textos: una señal, un significado | `apps/admin/src/app/pages/ForbiddenPage.tsx:13` y `:15` (el mismo `forbidden.title` en el `h1` y en el `EmptyState`) | baja | Título distinto en el estado vacío (como `tenants.forbiddenTitle`). | S | corregido: señal `activity` sin datos por `BroadcastChannel` (`shared/api/refresh.ts`, `sessionStore.ts`, `session.constants.ts` `ACTIVITY_BROADCAST_MS`); la pestaña con aviso lo retira al recibirla. Sin storage ni tokens |
| R10-CP-16 | 4 feedback / 1F anuncios | `apps/admin/src/features/tenants/pages/TenantsPage.tsx:75-77` (`role="status"` «actualizado N») y `apps/admin/src/shared/ui/ListToolbar.tsx:16` (`aria-live` con el mismo contador): doble anuncio | baja | Dejar solo uno (el contador de `ListToolbar`) y que el estado sr-only diga solo «Actualizando». | S | corregido: selector «Ordenar por» en `TenantsFilters.tsx` (visible sin tabla), `SORT_OPTIONS` en `tenants.constants.ts`, `TenantsPage.tsx` (M, fase C): `useCpQuery` en `shared/api`; se deja para el mismo trabajo que R10-CP-06 para no migrar dos veces (tamaño L, transversal): mover a `packages/ui` `ErrorState`, `Dialog`, `ListToolbar`, `Pagination`, `DetailHeader`, `Table`, `LoadingRegion`, `StatCard` con textos por props, y `ApiError`/formateadores a un paquete compartido. Toca `packages/**` y `src/**` (servidor): exigir `X-Requested-With: SalePilot-Client` (o validar `Origin`) en `apps/api/src/modules/controlplane/http/routes.ts`; el front lo enviará en login, MFA, refresh y logout cuando el servidor lo exija (cambiar los dos puntos de `shared/api/client.ts` y `refresh.ts`) (CI/despliegue, fuera de apps/admin): `headers.ts` debe añadir `Strict-Transport-Security: max-age=31536000; includeSubDomains` y `Cache-Control: no-store` al HTML; generar `_headers`/nginx desde `securityHeaders()` y añadir `build:admin` a `.github/workflows/ci.yml` con prueba de `dist/index.html` |
| R10-CP-17 | 1F tablas / accesibilidad | `apps/admin/src/features/tenants/components/TenantsTable.tsx:31` (`aria-label` = «Nombre») | baja | Nombre accesible «Listado de negocios» (clave i18n nueva). | S | corregido: enlace «Ver métricas de este negocio» en la ficha (`TenantDetailPage.tsx`) hacia `/panel?tenantId=`; el campo del dashboard sigue siendo texto (combobox con búsqueda, pendiente) |
| R10-CP-18 | 1 / ruido de tabulación | `TenantsTable.tsx:66-91` y `TenantCards.tsx:25-44`: el enlace y el `IconButton` «Abrir» llevan al mismo destino (2 paradas por fila) | baja | Quitar el `IconButton` redundante, o dejarlo con `tabIndex={-1}` si se quiere el área táctil. | S | pendiente |
| R10-CP-19 | 6 estados de arranque / landmarks | `apps/admin/src/features/auth/pages/AccessPage.tsx:57-65` (rama `restoring` sin `<main>` ni `h1`) frente a `:73` | baja | Envolver el esqueleto en `<main>`. | S | pendiente |
| R10-CP-20 | 5 accesibilidad (foco del menú) | `apps/admin/src/app/layouts/AccountMenu.tsx:24-25` (`triggerRef` declarado y sin uso) y `apps/admin/src/shared/hooks/useDismiss.ts:4-20` (Escape cierra sin devolver el foco) | baja | Enfocar el disparador al cerrar con Escape y el primer control al abrir. | S | pendiente |
| R10-CP-21 | Reloj / consistencia | `apps/admin/src/features/dashboard/hooks/useOverview.ts:45-46` y `:61` (`new Date()`/`Date.now()`) en lugar de `nowMs` de `shared/lib/clock.ts`. Es solo UX de revalidación, no decide acceso. | baja | Usar `nowMs()`. | S | pendiente |
| R10-CP-22 | 7 gráficas / contraste | `apps/admin/src/features/dashboard/components/TrendChart.tsx:77` y `:93` (`text-[11px]`); contraste **NO COMPROBADO**. El resto cumple: SVG `aria-hidden` (`:72`), resumen sr-only (`OverviewContent.tsx:50-52`) y vista de tabla (`ChartTable.tsx`). | baja | Subir a 12 px y verificar 4,5:1 en claro y oscuro. | S | pendiente |
| R10-CP-23 | 1F carga: un solo `role="status"` | `apps/admin/src/shared/ui/EnvironmentBanner.tsx:15` (banner permanente con `role="status"` junto a `LoadingRegion`); `apps/admin/src/shared/ui/RoleBadge.tsx:2` (importación profunda de `@salepilot/ui/atoms/atoms.styles`, señal de que falta el `Badge`) | baja | Quitar el `role` al banner (es estático) y usar `Badge` desde `packages/ui`. | S | pendiente |

## Verificado sin hallazgos (con evidencia)

- **Token solo en memoria.** `shared/api/tokenStore.ts:1-10`; el refresh va en cookie HttpOnly (`refresh.ts:46-50`). El storage guarda solo `app_theme_mode` (`shared/theme/ThemeContext.tsx:17-42`, con `try/catch`). Ningún `console.*`, `style=`, `any` ni `dangerouslySetInnerHTML` en `apps/admin/src` (grep). Los mocks quedan fuera de producción (`main.tsx` con `import.meta.env.DEV`, `vite.config.ts` con `publicDir: false`).
- **Rotación de refresh.** Un refresh en vuelo por pestaña y `navigator.locks` entre pestañas; solo 401/403 cierran la sesión, un fallo de red o 5xx no (`refresh.ts:55-90`). Un solo reintento tras 401 (`client.ts:32-39`).
- **Permiso real en el servidor.** `RequirePermission` y `can()` se declaran UX (`guards.tsx`, `SessionProvider.tsx`); un 403 se trata igual que la guarda (`TenantsPage.tsx:59`, `TenantDetailPage.tsx:88-90`); `x-cp-permission` lo impone `apps/api/src/modules/controlplane/http/guard.ts`.
- **Privacidad.** `ownerContactMasked` llega enmascarado del servidor (`TenantDetailPage.tsx:160`); la ficha de suspensión muestra solo el rol de quien actuó. No hay datos personales en la URL (solo `tenantId` opaco, `q`, rango y página).
- **Suspender/reactivar.** `dismissible={false}` al suspender, motivo de 10 a 500, botón principal desactivado hasta que es válido, una clave de idempotencia por intento y nueva clave si cambia el motivo (`useTenantTransition.ts`), 409 con recarga conservando el motivo, bloqueo del doble clic (`inFlight`).
- **Patrones de listado.** Búsqueda con debounce de 300 ms y `replace` (`TenantsFilters.tsx:24-32`), contador honesto con «Cargando…», una sola vista montada con `useMediaQuery`, paginación con corrección de página fuera de rango (`TenantsPage.tsx:51-55`), esqueleto con dimensiones finales por vista (`TenantsSkeleton.tsx`).
- **Responsive.** Rejillas `RESPONSIVE_GRID.{metrics,entity,filters,form}` y breakpoints solo de `packages/ui`; navegación colapsada hasta `lg`.
- **i18n y formatos.** Sin literales en TSX (grep); `Intl` con COP/Bogotá, `toMetricNumber` en las tarjetas (`OverviewContent.tsx:61-68`) con valor exacto en `title` y sr-only (`MetricCard.tsx`).
- **Los 4 criterios en el flujo de acceso.** Errores genéricos sin revelar si el correo existe, cuenta atrás ante 429 (`accessErrors.ts`), intentos restantes (5), vuelta al paso 1 conservando el correo, foco al `h1` en cada paso, `autoComplete="one-time-code"`, pegado saneado.

## Propuesta de Mejora (Accionable)

**Fase A: seguridad y flujos (primero).**
1. R10-CP-01: `phase` en `CpSection` y filtro por `isDevelopmentMode`.
2. R10-CP-02: contrato y pantalla de alta/recuperación de MFA. Registrar en `docs/backend/decisiones.md`.
3. R10-CP-03 y R10-CP-05: señal de actividad entre pestañas y cabecera anti-CSRF en los 4 POST con cookie.
4. R10-CP-04: HSTS, `no-store`, plantilla de despliegue y `build:admin` con prueba de `dist/index.html` en CI.

**Fase B: fricción y consistencia.**
5. R10-CP-08, 09, 10 y 11: orden en tarjetas, enlace «Ver métricas» desde la ficha, foco tras la acción y fechas en Bogotá.
6. R10-CP-13 a 23: ajustes de accesibilidad y ruido (cada uno es de tamaño S).

**Fase C: Design System compartido (un trabajo con catálogo e inventario de 1F).**
7. R10-CP-06, 07 y 14: promover a `packages/ui` las piezas duplicadas con textos por props, mover `ApiError` y los formateadores a un paquete compartido y crear `useCpQuery`. Actualizar `docs/decisiones.md`, el catálogo `/ui` y `design-system-guard`.

**Fase D: pruebas.**
8. R10-CP-12: una prueba por flujo (inicio con MFA, suspender/reactivar, métricas, cuentas cuando exista), más axe y comprobación a 6 anchos con el e2e del panel. Primero inactividad y reintento tras 401.

**Pendiente de recorrido real** (NO COMPROBADO arriba): 6 anchos, contraste, áreas táctiles medidas y lector de pantalla. Debe hacerlo quien tenga navegador conectado antes de dar la auditoría por cerrada.

## Desviaciones aceptadas

- **Reactivar exige motivo** de 10 a 500 caracteres aunque no sea destructivo (`TenantTransitionDialog.tsx`). Es auditoría del servidor (`AUDITED_PERMISSIONS` incluye `tenant:suspend`, `packages/auth-rbac/src/permissions.ts`) y la regla de `apps/admin/CLAUDE.md` pide motivo en toda acción sobre un negocio.
- **`ChartTable` con contenedor de scroll** (`ChartTable.tsx:32`, `max-h-[32rem] overflow-auto`) y sin `Table`/`SortableTableHead`. Es la misma desviación ya aceptada para el panel (`docs/decisiones.md`, Re-auditoría del Dashboard), porque `Table bare` no ofrece altura máxima. Se revisa al ejecutar R10-CP-06.
- **Contacto del propietario sin `MaskedValue`** (`TenantDetailPage.tsx:160`). El catálogo del Control Plane no tiene `see_full_pii` y el servidor entrega el dato ya enmascarado, sin acción de revelar ni copiar.
- **`ComingSoonPage` en desarrollo.** Ya solo se registra con `isDevelopmentMode` (R10-CP-01 corregido), rotulada «Solo desarrollo».

## Resultado de la corrección

Fecha: 2026-11-21. Agente 9 con apoyo del 5. Solo `apps/admin`.

- **Altas:** R10-CP-01 corregida; R10-CP-02 parcial: ayuda en el paso 2 (2026-11-21) y, el 2026-11-22, contrato y servidor de alta y recuperación de MFA (ver `docs/backend/decisiones.md`, «Control Plane — alta y recuperación de MFA»); pendientes las pantallas de `apps/admin`.
- **Medias corregidas:** 03, 08, 09, 10, 11. **Medias pendientes:** 04 y 05 (cabeceras y CSRF: servidor/CI), 06 (L, `packages/ui`), 07 (M, junto con 06), 12 (parcial).
- **Bajas:** 13, 15, 16, 17, 18, 19, 20 y 21 corregidas; 22 y 23 parciales; 14 pendiente (depende de 06).
- **Transversales pendientes:** mover duplicados a `packages/ui` (06 y 14), `Badge` para `RoleBadge` (23), cabecera anti-CSRF en `apps/api` (05), HSTS, `no-store`, plantilla de despliegue y `build:admin` en CI (04).
- **Sin comprobar:** recorrido a 6 anchos, contraste y lector de pantalla (no hay navegador).
- **Pruebas:** nuevas en `apps/admin/src/test/session-resilience.test.tsx`; ajustadas `access-flow`, `routes` y `tenants`.

## Ola 2 (2026-11-21)
Los transversales y hallazgos que esta ola dejó pendientes se trataron en: R10-ola2-D.md (CP-04 cabeceras y CI, CP-05 anti-CSRF). Sigue pendiente CP-02 (alta y recuperación de MFA: servidor). CP-06/07/14 corregidos en la Fase C (sección final). Las filas de la matriz de arriba cuyo id aparece allí cambian a «corregido (ola 2)»; el estado detallado de cada una está en esos informes.

## Resultado de la corrección (Fase C: R10-CP-06, 07 y 14, 2026-11-22)

- **R10-CP-06: corregido.** Movidos a `packages/ui` con textos por props: `Dialog` (`organisms/Dialog.tsx`), `ErrorState`, `DetailHeader`, `ListToolbar`, `Pagination`, `LoadingRegion`, `StatCard` (+ `statCard.styles.ts`, base con `min-w-0`), `Table`/`SortableTableHead` (`min-h-11`), `Badge`; hooks `useDebounce`, `useMediaQuery`, `useOnlineStatus`; `ThemeProvider` (`theme/ThemeContext.tsx`); formateadores (`format/formatters.ts`); `ApiError`/`classifyError`/`getRequestId`/`retryAfterOf` (`errors/apiError.ts`). `src/shared/ui` y `apps/admin/src/shared/ui` quedan como re-exports o envoltorios que inyectan su catálogo i18n; el panel también toma `ApiError` del paquete (`src/shared/api/client.ts`). `MetricCard` y `selectClasses.ts` del admin se retiran; `RoleBadge` usa `Badge` (cierra la parte pendiente de R10-CP-23). Catálogo `/ui`: muestra de `LoadingRegion` en «Estados y avisos» y entradas del inventario actualizadas.
- **R10-CP-07: corregido.** `apps/admin/src/shared/api/useCpQuery.ts` (clave, cancelación, sin carreras, `errorKind`, `requestId`, `isOffline`, `isForbidden`, revalidación al volver a la pestaña). Lo usan `useTenantsList.ts`, `useTenant.ts` y `useOverview.ts`.
- **R10-CP-14: corregido.** `Textarea` en `TenantTransitionDialog.tsx`, `Select` en `TenantsFilters.tsx` y `DashboardFilters.tsx`, `SegmentedControl` (`semantics="pressed"`, icono + texto) en `OverviewContent.tsx`, todos desde `packages/ui`.
- **Contrato:** `X-Requested-With: SalePilot-Client` declarado como `SalePilotClientHeader` obligatorio en las 17 mutaciones `/cp/*` (`docs/backend/decisiones.md`).
- **Pendiente (con motivo):** los formateadores del panel (`src/shared/i18n/formatters.ts`) siguen propios porque esa carpeta estaba bloqueada en este trabajo; el recorrido real a 6 anchos sigue NO COMPROBADO (sin navegador).
- **Verificación:** `npm run typecheck` (todos los workspaces), `npm -w apps/admin run lint`, `npm -w packages/ui run lint`, `npx eslint` de lo tocado en `src/`, `npm run lint:api`; pruebas: `apps/admin` 88/88; panel (design-system-guard, design-system-lab, dialog-focus-and-dismiss, error-state-cause, stat-card, table-sort, estados de listados y ficha, storefront-theme) en verde salvo `refund-order-dialog` («botón bloqueado mientras espera»), que falla por el cambio de `Button` (`isLoading` ya no pone `disabled`) del commit `1fbf5132`, ajeno a este trabajo.
