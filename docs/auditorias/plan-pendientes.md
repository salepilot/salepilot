# Plan de auditoría de pantallas pendientes

- **Creado:** 2026-10-30
- **Criterios:** los de `CLAUDE.md` (Metodología de Auditoría: clics y pasos, linealidad y errores, divulgación progresiva, resiliencia y feedback) más sus reglas (estados, responsive, iconografía, i18n, seguridad).
- **Formato de cada auditoría:** Diagnóstico General, Puntos de Fricción Detectados y Propuesta de Mejora (Accionable).
- **Regla de sprint: lo que surge en un sprint se define y se cierra en ese sprint; solo queda abierto lo que depende de otra persona, con responsable.
- Convención de commit:**** `feat(<área>): auditoria de <pantalla>`. Verificar con `npm run typecheck && npm run lint && npm test`.
- Las decisiones se registran solo en `docs/decisiones.md` (o `docs/backend/decisiones.md`). Este archivo es solo el seguimiento del avance.

## NOTA PARA OTRA IA: dónde voy

> **Siguiente (2026-10-31):** segunda pasada con los criterios de 1F, ordenada por criticidad: ver «Segunda pasada» más abajo. Empieza por la Fase 0 (barrido, guardas y pruebas de caracterización).
> **En curso:** reparto Claude y OpenCode cerrado: todas las tareas (C1–C7, O1–O8) hechas e integradas. La landing (Nivel 3) tiene ya su re-auditoría de 1F cerrada; sigue el resto del lote de apoyo.
> **Última actualización:** 2026-10-31. Rama base `feat/iconografia-funcional`.
> **Hecho:** pantalla 1 (`Subscription`), commit `feat(billing): auditoria de suscripcion`. Detalle en `docs/sesiones/27.md` y `docs/decisiones.md`.
> **Hecho (2026-10-31):** re-auditoría 1F de la landing (patrón L1), sesión 38. Verificada a 6 anchos con `e2e/landing-responsive.spec.ts` y `e2e/landing-header.spec.ts`, y con axe.
> **Siguiente paso:** integrada la rama de OpenCode (O8 Mi tienda `cdb9515`, O6 landing `84ba1d3`). C1–C4 y C7 hechas; textos legales (3 días) y `OfflinePage` (eliminada) cerrados. Queda el lote de apoyo S6 (Ayuda, Salud, 404, sin permiso y Design System) y los sprints S1 a S5.
> **Desvío ya cerrado (2026-10-30):** herramientas de desarrollo. Ruta `/ui` solo con `isDevelopmentMode`, «Banco de pruebas» (ancho 360–1536 px por iframe y estado deshabilitado) y tema registrado. Sirve para verificar cada pantalla de los componentes compartidos a 6 anchos. No hay que rehacerlo.
> Si retomas el trabajo: actualiza esta nota al empezar y al cerrar cada pantalla, y no dupliques una pantalla marcada «Hecha».

## Reparto de trabajo (Claude y OpenCode)

Los dos agentes trabajan **en paralelo, en ramas y carpetas distintas** (git worktree), con archivos que no se cruzan. Claude integra.

### Reglas de convivencia

1. **Ramas.** Claude: `feat/iconografia-funcional` (esta carpeta). OpenCode: rama `audit/opencode` en `../salepilot-oc` (`git worktree add ../salepilot-oc -b audit/opencode feat/iconografia-funcional`). Nadie hace push a `main`.
2. **Propiedad de archivos.** Solo Claude edita `src/shared/ui/**`, `src/shared/navigation/**`, `src/mocks/**`, `api/openapi.yaml`, `CLAUDE.md`, `docs/decisiones.md` y este plan. OpenCode edita solo los archivos de sus tareas (tabla de abajo) y los textos de `src/shared/i18n/locales/es-CO.ts` dentro del bloque de su feature.
3. **Si OpenCode necesita un componente compartido o un cambio de contrato:** lo anota en «Peticiones para Claude» (abajo) y sigue con otra pantalla. No copia ni crea componentes compartidos.
4. **Decisiones.** OpenCode no escribe en `decisiones.md`: las deja en «Decisiones nuevas» de su nota `docs/sesiones/OC<N>.md` (una línea: fecha, decisión, motivo). Claude las copia al integrar (regla de `docs/sesiones/README.md` para ramas paralelas).
5. **Una pantalla = un commit** `feat(<área>): auditoria de <pantalla>`, tras `npm run typecheck && npm run lint && npm test` en verde (mostrar solo errores). Antes de cambiar código: plan de 5 líneas y decisiones abiertas, en la nota de sesión.
6. **Integración.** Al cerrar cada sprint OpenCode avisa; Claude hace `git merge --no-ff audit/opencode`, resuelve conflictos (los esperables: `es-CO.ts`), corre la suite completa y actualiza la tabla de abajo. Después OpenCode hace `git rebase`/`merge` de la rama base antes de seguir.
7. **Subagentes.** Solo para lectura y barridos (un agente por pantalla que devuelve el diagnóstico de los 4 criterios). Quien edita es el agente principal. Nunca dos agentes editan el mismo archivo.
8. **Cada pantalla se entrega con el formato de `CLAUDE.md`:** Diagnóstico General, Puntos de Fricción Detectados y Propuesta de Mejora, más verificación a 360, 640, 768, 1024, 1280 y 1536 px con el script de la tarea O1 (cuando exista) o con el «Banco de pruebas» (`/ui`).

### Tareas

| ID | Responsable | Sprint | Pantalla o tarea | Archivos |
|---|---|---|---|---|
| C1 | Claude | A | **Hecha (sesión 28).** Catálogo (+ `ProductModal`, importar y exportar) | `features/orders/pages/Catalog.tsx` y componentes |
| C2 | Claude | A | **Hecha (sesión 29).** Bots y configuración del bot | `features/bot/**` |
| O1 | OpenCode | A | **Primero:** script Playwright que recorre las pantallas a 6 anchos y falla si hay scroll horizontal; entra al panel con el usuario del mock | `e2e/responsive-*.spec.ts` (nuevo) |
| O2 | OpenCode | A | Equipo y permisos; Salud de la app. Antes, revisar qué ya cambió en `features/team` | `features/team/**`, `features/health/**` |
| O3 | OpenCode | A | Registro, bienvenida y onboarding (resolver los dos `OnboardingPage`) | `features/onboarding/**`, `app/pages/SignupPage.tsx`, `app/pages/OnboardingPage.tsx` |
| C3 | Claude | B | **Hecha (sesión 30).** Carrito, checkout, resultado y confirmación; ficha de producto (dinero, legal, idempotencia) | `features/storefront/pages/{Cart,Checkout,CheckoutResult,OrderConfirmation,ProductDetail}Page.tsx` |
| O8 (antes C5) | OpenCode | B | **Hecha (auditoría de OpenCode, `cdb9515`; a revisión de Claude).** Mi tienda (requisitos legales para publicar). Reasignada el 2026-10-30 | `features/store-settings/**` |
| O4 | OpenCode | B | Inicio, categoría, búsqueda y políticas de la tienda | `features/storefront/pages/{StorefrontHome,CategoryPage,SearchPage,LegalPolicyPage}.tsx` |
| O5 | OpenCode | B | Legal, 403, 404 y sin conexión | `app/pages/{LegalDocumentPage,ForbiddenPage,NotFoundPage,OfflinePage}.tsx` |
| C4 | Claude | C | **Hecha (sesión 31).** Acceso: login, registro, olvido, reinicio, métodos y retorno (token en memoria, seguridad) | `features/auth/**` |
| O6 | OpenCode | C | **Hecha (`84ba1d3`).** Landing de marketing (10 secciones) y sus rejillas propias del trinquete | `app/pages/landing/**`, `MarketingLandingPage.tsx` |
| C7 (antes O7) | Claude | C | **Hecha (sesión 32; los 24 organismos con muestra).** Muestras en vivo de los organismos del catálogo | `app/pages/designSystem/**` |
| C6 | Claude | siempre | Integración, `shared/ui`, decisiones, documentos y revisión de lo que entregue OpenCode | — |

### Peticiones para Claude

_(OpenCode: añade aquí una línea por petición: pantalla, qué falta en `shared/ui` o en el contrato, y qué hiciste mientras tanto.)_

- ~~Integración (sprint A)~~: integrada el 2026-10-30 (suite 819 en verde).
- ~~O8 (Mi tienda)~~: cerrado. «Producto visible» enlaza al Catálogo cuando falta; entrega y pago son banderas que fija el servidor y el front solo las refleja (sin formulario en esta fase).
- ~~Landing (O6)~~: cerrado. `LinkButton` acepta URLs absolutas; las cifras de métricas salen de Branch (CCCE) con enlace de fuente y la calculadora es un escenario con variables del usuario (ticket de referencia calculado con esa fuente).
- ~~Integración (sprint B)~~: integrada (suite 822). Original: rama `audit/opencode` lista para `git merge --no-ff` (O4 `48fbea3`, `fc29955`, `8abb7fd`, `28afe60`; O5 `0cb8205`, `8fc1b34`, `8e44eda`, `705fedc`). 821 tests y e2e 6/6 (panel y tienda). Conflicto esperado en `es-CO.ts` y este plan.
- ~~Catálogo a 1024 px~~: resuelto por la auditoría C1 (script en verde).
- ~~Iconos inexistentes~~: no se reproduce en el HEAD integrado (typecheck y lint en cero). **En esta copia con `npm install` sí: 13 errores (`Trash2`/`History`/`Fingerprint`) en contactos, conversaciones, canales, Catálogo, bot y `shared/ui/CartLines`; revisar la versión de `lucide-react` del entorno.**
- ~~Filtros de la tienda (O4)~~: atendido (chips con nombre y etiqueta, botones del DS). Original: `FiltersPanel` muestra los chips como `clave: valor` sin traducir y usa un `<button>` crudo para «Limpiar todo»; necesita el nombre de la faceta y la etiqueta de la opción, y un botón del DS. No lo edito (`shared/ui`).
- ~~Contador de listados (O4)~~: atendido («Mostrando N»). Original: `CatalogListingLayout` dice «N productos encontrados» con la página cargada; con cursor debería ser «Mostrando N». No lo edito (`shared/ui`).
- ~~SearchBox (O4)~~: atendido (`initialValue`, usado en `/search`). Original: no acepta valor inicial; en `/search` se usa vacío como «buscar de nuevo». Para precargar `q` hace falta la prop.
- ~~Textos legales (O5)~~: cerrado, los Términos dicen 3 días (aprobado el 2026-10-30).
- ~~Sin conexión (O5)~~: cerrado, `OfflinePage` se elimina (no es ruta; lo cubren el banner de `Layout` y `ErrorState`).

## Ya auditadas (según commits `audit*`/`feat(...)`)

Canales y ajustes (`Settings`), Conversaciones, Dashboard, Pedidos (lista y detalle), Contactos y Ayuda.

## Pendientes

Estado: `Pendiente` · `En curso` · `Hecha` (con el commit).

| Fase | # | Pantalla | Archivos principales | Estado |
|---|---|---|---|---|
| 1 | 1 | Suscripción y plan | `features/billing/pages/Subscription.tsx` | Hecha (`feat(billing)`; falta verificar en navegador) |
| 1 | 2 | Catálogo (+ `ProductModal`, importar y exportar) | `features/orders/pages/Catalog.tsx` | Hecha (`feat(catalog)`, sesión 28; falta navegador; `ProductModal` hecho en la 2.ª pasada) |
| 1 | 3 | Bots y configuración del bot | `features/bot/pages/Bots.tsx`, `BotConfigDetail.tsx` | Hecha (`feat(bot)`, sesión 29; falta navegador; bloqueo al salir y 2.ª pasada de `BotSimulator` hechos) |
| 2 | 4 | Inicio, categoría y búsqueda de la tienda | `features/storefront/pages/StorefrontHome.tsx`, `CategoryPage.tsx`, `SearchPage.tsx` | Hecha (`feat(storefront)` `48fbea3`, `fc29955`, `8abb7fd`) |
| 2 | 5 | Ficha de producto | `ProductDetailPage.tsx` | Hecha (`feat(storefront)`, sesión 30) |
| 2 | 6 | Carrito, checkout y confirmación | `CartPage.tsx`, `CheckoutPage.tsx`, `CheckoutResultPage.tsx`, `OrderConfirmationPage.tsx` | Hecha (`feat(storefront)`, sesión 30) |
| 2 | 7 | Políticas de la tienda | `LegalPolicyPage.tsx` | Hecha (`feat(storefront)` `28afe60`) |
| 3 | 8 | Acceso | `features/auth/pages/*` (6 pantallas) | Hecha (`feat(auth)`, sesión 31; registro ya auditado por OpenCode) |
| 3 | 9 | Registro y onboarding (duplicación resuelta: se eliminaron los wrappers de `app/pages`) | `features/auth/pages/Register.tsx`, `features/onboarding/pages/*` | Hecha (`feat(onboarding)` `620078f`) |
| 4 | 10 | Mi tienda | `features/store-settings/**` | Hecha (`feat(store-settings)` `cdb9515`; OpenCode, por indicación) |
| 4 | 11 | Equipo y permisos | `features/team/pages/TeamManagement.tsx` | Hecha (`feat(team)` `b369736`) |
| 4 | 12 | Salud de la app | `features/health/pages/AppHealth.tsx` | Hecha (`feat(health)` `00aee3c`) |
| 5 | 13 | Landing de marketing | `app/pages/MarketingLandingPage.tsx`, `landing/*` | Hecha (`feat(landing)` `84ba1d3`) |
| 5 | 14 | Legal, sin permiso, 404 y sin conexión | `LegalDocumentPage.tsx`, `ForbiddenPage.tsx`, `NotFoundPage.tsx`, `OfflinePage.tsx` | Hecha (`feat(legal)` `0cb8205`, `feat(apoyo)` `8fc1b34`, `8e44eda`, `705fedc`) |
| 5 | 15 | Design System (muestras en vivo de organismos) | `app/pages/designSystem/**` | Hecha (`feat(design-system)`, sesión 32; C7) |

## Segunda pasada: re-auditoría con los criterios de 1F (plan 2026-10-31)

Las 15 pantallas de la tabla anterior se auditaron con los 4 criterios originales. Esta pasada **no rehace** esas auditorías: aplica solo lo nuevo (patrón, consistencia, carga y reutilización, `docs/decisiones.md` §1F) y se ordena por **criticidad del negocio**, no por área. Las decisiones siguen viviendo solo en `docs/decisiones.md`; aquí va el seguimiento.

### Lista de revisión por pantalla (los criterios nuevos)

| # | Criterio | Qué se comprueba |
|---|---|---|
| N1 | Patrón | La pantalla declara su patrón de 1F (P1 a P10, T1 a T5, L1) y lo cumple; toda desviación está justificada en el Registro |
| N2 | Encabezado y retorno | Fichas, altas y ediciones con `DetailHeader` (retorno a la izquierda del título); sin bloques copiados a mano |
| N3 | Barra de listado | Contador y controles de vista en `ListToolbar`; un enlace de navegación no vive en esa barra; el selector de densidad solo si aporta |
| N4 | Textos | Título en sustantivo, botón en verbo; el título y el botón que lleva a la pantalla no dicen lo mismo; destino en singular o plural según la realidad; sin mayúsculas sueltas |
| N5 | Señales | Ninguna insignia o aviso repite el significado de otro en la misma pantalla |
| N6 | Distribución y atajos | Lo más usado arriba; el flujo habitual a un clic desde el resumen; acciones del mismo tipo juntas |
| N7 | Carga | Patrón elegido según la tabla «Patrón de carga»: esqueleto con estructura final dentro de un único `role="status"`; contador «Cargando…»; sin esqueleto en recargas; `Spinner` solo en esperas sin forma |
| N8 | Reutilización | Escalera de 1F: nada duplicado; lo que se repite en 2 o más pantallas pasa a `shared/ui` con su entrada en el inventario y el catálogo `/ui` |

Más lo ya vigente: los 4 criterios de `CLAUDE.md`, estados completos, responsive a 6 anchos y WCAG 2.2 AA.

### Hallazgos de partida (semilla, ya verificados)

- Las pantallas de índice (Pedidos, Contactos, Catálogo, Conversaciones, Reservas, Bots, Canales, Equipo, Suscripción, Dashboard…) arman su encabezado (título, subtítulo y acciones) a mano. `PageShell` ya lo hace pero solo lo usan 3 pantallas. **Decisión abierta con propuesta** (ver abajo). **Resuelto el 2026-10-31: todas usan `PageHeader`.**
- `Settings` (Canales) es la única pantalla con `ViewModeToggle` fuera de `ListToolbar`. **Resuelto el 2026-10-31: `Settings` usa `ListToolbar`.**
- Las pantallas «sin permiso» y «no encontrado» usan `BackButton` suelto; es válido porque no llevan título propio.
- `PageShell` muestra `error.message` crudo en el error; la regla pide `ErrorState` con `requestId` y mensaje propio.
- `Spinner` en pantallas: `AccessReturn` y `CheckoutResultPage` (esperas sin forma; válidos, pero se revisa que tengan texto y foco).
- Tras volver decorativo a `Skeleton`, todo contenedor con `aria-busy` necesita `role="status"`. Ya corregidos: `PageShell`, `StatCard`, `AttentionList`, `SalesChart`, `UsageSummary`, `OnboardingChecklist`, `StorefrontHome`.

### Fase 0: línea base y guardas (antes de tocar pantallas)

Una sola vez, para que la pasada no se deshaga sola. **Todo con trinquete**, como `RESPONSIVE_GRID_BASELINE`: no se pueden sumar archivos nuevos y, al migrar uno, sale de la lista.

1. **Barrido de lectura** (subagentes solo para leer, uno por grupo de pantallas): devuelve por pantalla qué criterios N1 a N8 incumple. No edita.
2. **Guardas en `src/test/design-system-guard.test.ts`:**
   - Toda página de ficha, alta o edición usa `DetailHeader`.
   - Todo `ViewModeToggle` de un listado va dentro de `ListToolbar`.
   - `Skeleton` no lleva `role`, y todo `aria-busy="true"` de carga tiene `role="status"`.
   - `Spinner` solo en una lista blanca de pantallas.
3. **Pruebas de caracterización de lo crítico** (ver «Protección previa»): se escriben **antes** de refactorizar, y se verifican en verde sobre el código actual.
4. **Medir los esqueletos** a 360 y 1536 px contra el contenido real y ajustar las alturas estimadas.

Salida: lista de desviaciones por pantalla en la tabla de abajo.

**Resultado de la Fase 0 (2026-10-31):**

- Guardas añadidas en `src/test/design-system-guard.test.ts`. Sin excepciones: `ListToolbar`, `DetailHeader` y las muestras en vivo tienen la lista de pendientes vacía. `Spinner` se limita a `AccessReturn` y `CheckoutResultPage`, que son esperas sin forma conocida y cumplen la regla.
- `PageHeader` creado y aprobado; `PageShell` lo compone y ya no muestra el error crudo. Adoptado en el resumen del bot; el resto de pantallas de índice se migra en el sprint de su área.
- Línea base de lo crítico verde: 22 archivos de prueba y 269 pruebas (checkout, tienda, planes y prueba, acceso, conversaciones, pedidos, contactos y catálogo). No se corrió la suite completa.
- Barrido de carga (señal, no diagnóstico: cuenta `Skeleton` en la rama de carga de cada página). Revisar a mano en su sprint por tener 2 o menos bloques: `Contacts`, `Orders`, `Settings`, `BookingNew`, `BookingPage`, `WaitlistPage`, `StoreSettingsPage` y `StorefrontHome`. Las pantallas sin rama de carga propia (`Dashboard`, `Conversations`, `Bookings`, `CategoryPage`, `CheckoutPage` y otras) la delegan en componentes hijos, y ahí se revisa.
- Hueco de lo crítico, **resuelto**: la cabecera del chat sí tenía prueba, pero `see_full_pii` solo se respetaba allí. El detalle de contacto, pedido y reserva, y el control de privacidad de la lista de contactos, dejaban revelar y copiar sin permiso. Corregido, con pruebas (`pii-permission`, `contacts-page`). El efecto de la pausa del bot sobre las conversaciones lo ejecuta el servidor y el mock no lo simula, por lo que no se puede probar en el front.
- Pendiente de la Fase 0: medir los esqueletos a 360 y 1536 px en el navegador.

### Orden por criticidad

**Nivel 0, dinero, ley y acceso** (primero y con más protección):

| Sprint | Pantalla | Por qué es crítica | Criterios que más pesan |
|---|---|---|---|
| S1 | Carrito, checkout, resultado de pago y confirmación (`CartPage`, `CheckoutPage`, `CheckoutResultPage`, `OrderConfirmationPage`) | Aquí se cobra. Totales legales, idempotencia, estados de pago | N7 (espera del pago), N4, N5; N1 sin tocar el flujo |
| S1 | Ficha de producto, reserva y lista de espera de la tienda (`ProductDetailPage`, `BookingPage`, `WaitlistPage`) | Origen de la compra y de la reserva | N7, N8, N6 |
| S2 | Suscripción, planes y prueba (`Subscription`, `PlanGateModal`, `PaymentCheckoutModal`, resultado de cobro) | Ingresos y entitlements; el servidor decide | N5 (estados de plan), N4, N7 |
| S2 | Acceso, registro y onboarding (6 pantallas de `auth`, `OnboardingPage`, `WelcomePage`) | Puerta de entrada y activación | N7 (`AccessReturn`), N4, N2 |
| S2 | Políticas y documentos legales | Obligación legal en Colombia | N1, N7; los textos legales no se tocan |

**Nivel 1, operación diaria:**

| Sprint | Pantalla | Por qué | Criterios |
|---|---|---|---|
| S3 | Conversaciones (lista, hilo, nuevo lead, traspasos, bot en pausa) | Atención al cliente en tiempo real | N6, N7, N5 |
| S3 | Pedidos (lista y detalle) | Cumplimiento de ventas | N2 y N3 (ya migradas), N7 |
| S4 | Agenda y reservas (lista, calendario, detalle, alta) | Servicios | N2 y N3, N7 |
| S4 | Contactos (datos personales, supresión) | Privacidad, habeas data | N3, N7; `MaskedValue` y permisos intactos |
| S4 | Catálogo (lista, ficha, formulario, inventario) | Base de la tienda | N3, N7, N8 |

**Nivel 2, configuración:**

| Sprint | Pantalla | Criterios |
|---|---|---|
| S5 | Bot (resumen, configuración, prueba): solo el delta | N7 (medir esqueletos), N4 |
| S5 | Mi tienda | N1 (P4), N4, N7 |
| S5 | Canales (`Settings`, conectar) | N3 (`ListToolbar`), N6 |
| S5 | Equipo (lista, invitación) | N3, N5 |
| S5 | Dashboard | N7, N5 |

**Nivel 3, apoyo:** S6. Ayuda, Salud, 404, sin permiso y Design System (muestras de los componentes nuevos). Bajo riesgo; se hace en lote. La landing (L1) se cerró el 2026-10-31 en la sesión 38.

### Protección previa de lo crítico

Regla: **una pantalla de Nivel 0 o 1 no se refactoriza si su comportamiento no está cubierto por una prueba en verde.** Si falta, se escribe primero.

| Flujo | Pruebas existentes que se ejecutan | Lo que hay que añadir si falta |
|---|---|---|
| Checkout y pago | `session12e-storefront-checkout`, `session12d-storefront-product-cart`, `storefront-high-priority`, `public-pages-no-billing` | Totales exactos con `MoneyText mode="exact"`; clave de idempotencia; estado de pago pendiente, fallido y exitoso |
| Reserva en tienda | `storefront-booking` | Cupo agotado, lista de espera |
| Planes y prueba | `plans-entitlements`, `session12-team-billing`, `session12b-onboarding` | Bloqueo por plan decidido por el servidor, no por el reloj del cliente |
| Acceso | `access-flow`, `access-methods`, `access-no-secrets`, `login-route`, `session7-auth-realtime` | Token solo en memoria; foco al `h1` |
| Conversaciones | `session9-conversations`, `conversations-page`, `conversation-orders-panel` | Traspaso y bot en pausa |
| Pedidos y contactos | `orders-flow`, `orders-expanded`, `contacts-page`, `session10-orders-contacts` | `MaskedValue` según `see_full_pii` |
| Catálogo | `catalog-master-detail`, `catalog-management` | Importar y exportar |

### Método por pantalla

1. Plan en 5 líneas y decisiones abiertas (regla de `CLAUDE.md`), con la lista N1 a N8 evaluada.
2. Si es Nivel 0 o 1: confirmar que la protección previa está en verde.
3. Informe en el formato de `CLAUDE.md` (Diagnóstico General, Puntos de Fricción, Propuesta) y, para componentes, la tabla de 1F (pieza, acción, componente, motivo, impacto).
4. Cambios que no alteran el comportamiento primero (textos, encabezado, carga); cambios de flujo, solo con aprobación.
5. Un componente nuevo o un cambio mayor espera aprobación; una mejora retrocompatible se hace directo y se registra.
6. Verificación: `npm run typecheck && npm run lint` y `npx vitest run` solo de los archivos tocados. **La suite completa solo al cierre de un sprint, explicando por qué y con tu autorización.**
7. Navegador: 360, 640, 768, 1024, 1280 y 1536 px (e2e `responsive-*`, `storefront-*`) y axe.
8. Un commit por pantalla: `feat(<área>): re-auditoria 1F de <pantalla>`. Se actualiza la tabla de seguimiento y la nota «dónde voy».

### Reglas de ejecución

- **Cambios de presentación, no de comportamiento**, en Nivel 0 y 1. Totales, impuestos, textos legales, plazos, idempotencia, permisos y entitlements no se tocan; si la auditoría pide un cambio de flujo, se propone y espera.
- **Propiedad de archivos y subagentes:** las de la sección «Reglas de convivencia» (solo Claude edita `shared/ui`, mocks, contrato y documentos de decisiones; los subagentes solo leen).
- **Reversible:** commits pequeños; si una pantalla de Nivel 0 o 1 rompe una prueba crítica, se revierte ese commit y se replantea.
- **Criterio de salida de un sprint:** typecheck y lint en cero, pruebas tocadas en verde, guardas sin archivos nuevos en la lista, 6 anchos verificados y la pantalla con su fila actualizada.

### Seguimiento

Estado: `Pendiente` · `En curso` · `Hecha` (con el commit).

| Fase | Sprint | Pantalla | Estado |
|---|---|---|---|
| 0 | — | Barrido de lectura y guardas | Hecha (guardas en verde; barrido por búsqueda de texto, sin subagentes) |
| 0 | — | Pruebas de caracterización de Nivel 0 y 1 | Hecha la línea base (269 pruebas en verde); faltan los huecos de PII en cabeceras de chat |
| 0 | — | Medir esqueletos a 360 y 1536 px | Pendiente (requiere navegador) |
| 1 | S1 | Carrito, checkout, resultado y confirmación | Pendiente |
| 1 | S1 | Ficha, reserva y espera de la tienda | Pendiente |
| 1 | S2 | Suscripción, planes y prueba | Pendiente |
| 1 | S2 | Acceso, registro y onboarding | Pendiente |
| 1 | S2 | Políticas y legales | Pendiente |
| 2 | S3 | Conversaciones | Pendiente |
| 2 | S3 | Pedidos | Pendiente |
| 2 | S4 | Agenda y reservas | Pendiente |
| 2 | S4 | Contactos | Pendiente |
| 2 | S4 | Catálogo | Pendiente |
| 3 | S5 | Bot (delta), Mi tienda, Canales, Equipo | Pendiente |
| 3 | S5 | Dashboard | Hecha (re-auditoría 1F, 2026-10-31; sesión 39; falta medir el esqueleto a 360/1536 px y axe en navegador) |
| 4 | S6 | Apoyo: Ayuda, Salud, 404, sin permiso y Design System (las muestras de los 20 componentes pendientes ya están añadidas) | Pendiente |
| 4 | S6 | Landing de marketing (patrón L1) | Hecha (re-auditoría 1F, 2026-10-31; sesión 38; 6 anchos y axe) |

**Resultado de la landing (2026-10-31, sesión 38):**

- **N1/N6:** patrón L1 confirmado con sus nueve piezas. La navegación (encabezado y pie) se genera de `landingSections.constants.ts` en el orden real de las secciones; antes «La plataforma» iba antes que «Impacto» pero la página las mostraba al revés.
- **N4:** una sola acción principal con una sola etiqueta («Crear cuenta») para el alta en hero, encabezado y cierre; el login se llama igual en todos lados. Se sustituyó «chats» por «conversaciones» y se corrigieron las mayúsculas sueltas de la simulación. El título del documento ya no es el antetítulo.
- **N5:** fuera «Bandeja multicanal en vivo» y el estado «Servicios operativos» (no había dato que los respaldara); el éxito de la compra se anuncia una sola vez y el pie de la simulación habla de la simulación, no de la venta.
- **N8:** `LinkButton` en todos los enlaces de acción, `Badge` en los pasos (antes el verde y el ámbar no daban 4,5:1), un `LandingSectionIntro` local para las cinco secciones, un `BentoCard` local para las cuatro tarjetas, y una sola fuente para navegación, producto de ejemplo y cifras de mercado (la calculadora deriva su ticket de ellas).
- **N7 (carga):** el esqueleto de ruta solo espejaba el héroe y una rejilla de 4 columnas que no era la de métricas (la real es 1→2), no tenía mosaico, pasos, calculadora, FAQ, cierre ni pie, y el pulso se aplicaba dos veces. Ahora replica las siete secciones con las mismas recetas y un único `role="status"`; las alturas quedan estimadas y su medición a 360/1536 sigue en la fase 0. Además, al recargar la entrada pública (`/` o `/landing` en el host del panel) se veía primero el spinner global de restauración de sesión («Iniciando sesión segura…») y después el esqueleto: dos cargas distintas para una ruta pública. `AuthProvider`/`AppProviders` aceptan un `restoringFallback` opcional y la entrada pública usa ahí el esqueleto de la landing; el spinner sigue reservado a las rutas del panel.
- **Organización de tarjetas:** las cuatro métricas van en 2×2 a propósito (la receta `metrics` deja la quinta columna vacía en 2xl y `entity` deja una huérfana en `lg`); el mosaico alterna dos tarjetas anchas y dos estrechas y se equilibra en `sm` y `lg`; la tercera tarjeta de pasos y el tercer resultado de la calculadora ocupan la fila en `sm` para no quedar solos; las vistas previas del mosaico comparten el mismo margen. Las cifras grandes conservan el texto de la fuente con un decimal (el formateador compacto lo recorta), por eso `StatCard` recibe `value` y no `metric`.
- **Simulador:** los controles de la demo salen del producto simulado a una barra del reproductor (pasos, etiqueta y pausa); el bot responde con su indicador en el hilo y ya no escribe en el compositor. La variación incluye el traspaso a una asesora humana (aviso de sistema), que **sí** escribe en el compositor, y adjuntos de producto y pedido dentro de la conversación. Los mensajes entrantes dejan de mostrar palomitas de entrega; solo las llevan el bot y la asesora.
- **Calculadora:** controles a la izquierda y resultado en una columna fija a la derecha desde `lg`, con el llamado a la acción dentro del resultado; un `role="status"` con un resumen conciso anuncia los cambios sin repetir las tres tarjetas.
- **Accesibilidad:** la demostración tiene pausa y reanudación reales (teclado y táctil), arranca en pausa con `prefers-reduced-motion`, los puntos de paso tienen nombre y `aria-current`, el selector de canal es un grupo con `aria-pressed`, cada sección declara su `aria-labelledby` y la barra lateral del mock queda fuera del árbol accesible (WCAG 2.2.2 y 2.4.6).
- **Verificación:** `e2e/landing-responsive.spec.ts` (6 anchos, sin scroll horizontal) y `landing-header.spec.ts` en verde; `marketing-landing.test.tsx` cubre orden de navegación, regiones con nombre, pausa y axe, y `page-skeletons.test.tsx` la estructura de carga (7 secciones y pie).

### Decisiones abiertas (propuesta ajustable)

- ~~Encabezado de las pantallas de índice~~: aprobado el 2026-10-31 y creado como `PageHeader`. Original: extraer el encabezado de `PageShell` a una molécula `PageHeader` (título, subtítulo, acciones, mismo marcado) que `PageShell` compone, y adoptarla en las pantallas de índice de manera gradual, un sprint por área. Motivo: se repite en unas 15 pantallas, supera el umbral de 2, y reutiliza lo que ya existe en lugar de inventar. Es un componente nuevo, así que **espera tu aprobación** al llegar al sprint S1.
- ~~`PageShell` y el error crudo~~: hecho. Original: que `PageShell` use `ErrorState` con `requestId` y mensaje propio (mejora retrocompatible, se hace en la Fase 0).
- **Orden de sprints.** Propuesta: el de arriba. Se ajusta si el negocio prioriza otra área.

## Deuda transversal (en paralelo)

- 3 archivos con rejillas propias justificadas en el trinquete de `src/test/design-system-guard.test.ts`: héroe y `PlatformPreview` (composición asimétrica) y `PageSkeletons` (espeja la landing).
- Verificar en navegador a 360, 640, 768, 1024, 1280 y 1536 px (pendiente desde la sesión 26; la landing se verificó el 2026-10-31 con `e2e/landing-responsive.spec.ts` y `landing-header.spec.ts`).

**Resultado del Dashboard (2026-10-31, sesión 39):**

- **N7:** un solo anuncio de carga y solo en la primera carga; el cambio de periodo conserva los datos (`keepPreviousData`) en lugar de volver al esqueleto.
- **N6:** estado sin conexión con banner y últimos datos; la guía de activación completada se reduce a una línea.
- **N5/N8:** variación y fechas con `Intl`; el resumen accesible de la gráfica incluye ingresos; etiqueta del periodo sin duplicar.
- **Desviación aceptada:** tabla alterna con `max-h-80`.
- **Pendiente:** medir los esqueletos a 360 y 1536 px y correr axe (requiere navegador).
