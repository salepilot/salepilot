# R10 · Auditoría estática de patrones de pantalla · Área «panel-comercio»

Agente 5 (Arquitecto Frontend). Solo lectura del código; no se modificó `src/` ni la configuración.

## Diagnóstico General

**Requiere Optimización.** El área es madura: las listas usan `PageHeader`, `ListToolbar`, `Table` compacta con `SortableTableHead` + `useTableSort`, una sola vista montada con `useMediaQuery`, filtros en la URL, `FilterSheet`, `ErrorState` con reintento, 404 distinto de error de red, `MaskedValue` para teléfonos, `Dialog` destructivo con `dismissible={false}`, totales con `MoneyText` (por defecto `exact`) y sin literales fuera del catálogo i18n. No hay `any`, `console`, `lucide-react` fuera de `shared/ui`, `<style>`, colores sueltos ni `localStorage` directo en el área. Los hallazgos reales son de coherencia entre pantallas hermanas y de resiliencia:

- La pantalla de catálogo desmonta toda la página (cabecera, filtros y buscador) en cada recarga.
- Algunas rutas de edición no distinguen el permiso.
- Hay patrones de feedback y de carga heterogéneos.
- Dos pantallas sin carga anunciada.

## Alcance revisado

**Revisado (lectura estática):**

- Rutas y composición: `src/app/App.tsx:243-272` y `src/app/pages/DashboardRoute.tsx`.
- `src/app/hooks/useRouteFocusAndTitle.ts` (foco al h1 y título por ruta).
- Features completas:
  - `src/features/orders`: pedidos, incidentes de pago y catálogo del panel. Vive aquí, en `pages/Catalog*`, `components/Catalog*`, `hooks/useCatalog.ts`, `model/productForm.ts`.
  - `src/features/dashboard`.
  - `src/features/bookings`: agenda, calendario, lista de espera y ajustes (profesionales, servicios, horarios).
  - `src/features/health`.
  - `src/features/onboarding`.
- Contrastado contra CLAUDE.md, `docs/decisiones.md` §1B/1C/1F y `packages/ui/responsive.constants`.

**NO COMPROBADO (sin navegador):**

- Recorrido a 360, 640, 768, 1024, 1280 y 1536 px, y recargas, atrás y URL directa.
- Pulsar cada control y lo que anuncia.
- Medición de contraste AA, temas claro y oscuro, y textos largos o vacíos medidos.
- Transiciones entre estados (parpadeos o doble carga) y foco real.
- Comportamiento de los mocks (MSW).
- No se leyeron en detalle: `BookingActions`, `BookingCalendar` (solo estados y atributos), `ServicesPanel`/`ProfessionalsPanel`/`SettingsPanel` (solo estados de carga y diálogos), `OrderTimeline`, los formularios internos de `CatalogProductForm` y `model/productForm.ts`.
- Los hallazgos marcados «probable» necesitan confirmación en navegador.

## Puntos de Fricción Detectados

1. **Catálogo:** cualquier cambio de filtro o búsqueda cambia la clave de la consulta. Sin `placeholderData`, `isLoading` vuelve a ser true y `Catalog` devuelve el esqueleto de página completo. Se desmontan cabecera, filtros y el campo de búsqueda mientras la persona escribe, y se pierde el foco. Es una recarga con datos visibles y no debería usar esqueleto.
2. **Catálogo, alta y edición:** las rutas `catalogNew` y `catalogProductEdit` usan `ALL_ROLES`, y la página no consulta permisos. Un rol de solo lectura ve el formulario completo y el servidor rechaza al guardar. Falta el estado «sin permiso».
3. **Reservas:** el permiso de escritura se decide con listas de roles escritas en el código (`BOOKING_WRITE_ROLES`, `SETUP_WRITE_ROLES`) en lugar de `useRBAC().checkPermission`/`can()`, que usan pedidos y catálogo.
4. **Reservas:** `entitlements !== null` hace que, mientras cargan los entitlements, se monte la agenda y se disparen consultas. Si el plan no incluye reservas, luego se sustituye por la puerta de plan (parpadeo).
5. **Alta de reserva** (`BookingNew`): es un formulario P3 sin `UnsavedChangesGuard`. El formulario de producto solo confirma al pulsar «Cancelar», no al salir por menú o atrás.
6. **Títulos de rutas dinámicas (probable):** el `document.title` de `OrderDetail`, `BookingDetail` y `CatalogProductDetail` se fija en un efecto de la página cuyas dependencias son el dato. Con datos en caché, el efecto corre antes que el efecto del layout padre (`useRouteFocusAndTitle`), que lo pisa con el título genérico de la app. Para esas rutas el título puede quedar sin el número o nombre.
7. **Carga sin anuncio:** `OnboardingChecklist` (cuando se usa en `/onboarding`) muestra su esqueleto con `aria-hidden` sin ningún `role="status"` con «Cargando». En el panel lo cubre el `role="status"` del dashboard; en `/onboarding` no. `WelcomePage` usa `role="status"` sin `aria-busy`.
8. **Feedback de éxito heterogéneo:** el catálogo usa un aviso en línea con cierre. Los diálogos de pedidos usan `useToast`. La agenda usa tres `<p role="status">` duplicados (Servicios, Profesionales, Lista de espera). Una acción equivalente se confirma de tres maneras.
9. **Dashboard:** la vista de tabla de la gráfica envuelve `Table` en un `div` con scroll (`overflow-auto max-h-80`), lo que va contra la regla de tablas. El selector gráfica/tabla es un grupo hecho a mano de `IconButton` en lugar de `SegmentedControl` (`semantics="pressed"`) o `ViewModeToggle`.
10. **Dashboard, estado vacío:** con `isEmpty` se muestran a la vez el `EmptyState` y la fila completa de KPIs en cero. El vacío no es la señal principal.
11. **Una señal, un significado:**
    - `CatalogProductDetail` repite el estado del producto como insignia en la cabecera y como fila del resumen.
    - `AppHealth` dice «sin conexión»/operativo en el resumen, en la tarjeta «Conexión» y en insignias.
    - `AppHealth` muestra «Carga de página» con `performance.getEntriesByType('navigation')`, que es la carga inicial del documento y no la de esta pantalla en una SPA.
12. **Títulos y botones iguales (1F «Textos»):** en `BookingNew` el título de la pantalla (`bookingsNew.title`) es «Nueva reserva» y el botón de `Bookings` que lleva a ella usa la misma cadena (`Bookings.tsx:134`).
13. **Encabezados de error de ficha** (`OrderDetail`, `CatalogProductDetail`, `CatalogProductFormPage`, `BookingDetail`): arman a mano un `<h1>` más un `ErrorState`. En el catálogo, h1 y `ErrorState` repiten el mismo título. Los anchos difieren (`detail` frente a `form`) y el retorno es `Button` en pedidos, `BackButton` en catálogo.
14. **Skeleton no coincide con la vista final:** `BookingsList` pinta filas (`h-14`) también por debajo de `lg`, donde el resultado son tarjetas de la receta `entity`. El esqueleto del catálogo cubre la página completa (ver 1).
15. **Contadores de listado:** «Mostrando N» (pedidos, reservas, incidentes) cuenta lo cargado aunque haya más páginas (`hasNextPage`), mientras el catálogo muestra «N de total». Criterio de «contador honesto» no uniforme.
16. **Reservas, vacío sin filtros:** la acción es «Ver el catálogo» (`BookingsList.tsx:179`), no «Nueva reserva» (que el `PageHeader` ya ofrece). Es una acción poco directa para quien tiene permiso de crear.
17. **PII:** `OrderDetail` muestra nombre y dirección de envío sin `MaskedValue`, y `BookingDetail` muestra el nombre. Solo el teléfono está enmascarado. Si la política de `see_full_pii` incluye dirección, hay una brecha. Decisión de producto pendiente.
18. **Sin conexión por pantalla:** solo `Dashboard` y `AppHealth` consumen `useOnlineStatus`. El resto depende del banner global del layout (`Layout.tsx:142`, `OnboardingLayout.tsx:46`). Es correcto como patrón, pero conviene declararlo como desviación aceptada.
19. **Detalles menores:**
    - Textos de 10 y 11 px (`BookingCalendar`, `AppHealth`, `SetupGuideMenuLink`).
    - Títulos de tarjeta `<h2>` con icono decorativo en fichas.
    - Dashboard: fechas con `new Date('${fecha}T12:00:00')` en hora local, formateadas en America/Bogota (desfase de día solo si el navegador está muy lejos de Bogota).
    - Gráfica: dos series que solo se distinguen por tono.
    - `AppHealth` coloca tres tarjetas en la receta `entity` de 4 columnas, dejando un hueco a `xl`.

## Matriz de evidencia

| ID | Criterio | archivo:línea | Severidad | Corrección propuesta | Tamaño | Estado |
|---|---|---|---|---|---|---|
| R10-CO-01 | 4 Resiliencia / 5 Patrón de carga (recarga sin esqueleto) | `src/features/orders/pages/Catalog.tsx:162-173` (`isLoading` devuelve página completa); `src/features/orders/hooks/useCatalog.ts:50,91`; `src/features/orders/api/useCatalogApi.ts` (sin `placeholderData`) | alta | Añadir `placeholderData: keepPreviousData` a `useCatalogProducts`, y esqueleto solo del cuerpo (cabecera, filtros y `ListToolbar` siempre montados; `isLoading` en `ListToolbar`). Mismo criterio que `Orders.tsx:134` | M | corregido: `useCatalogApi.ts` (`placeholderData: keepPreviousData`), `Catalog.tsx` (cabecera, filtros y `ListToolbar isLoading` siempre montados; esqueleto solo del cuerpo) |
| R10-CO-02 | 2 Linealidad / sin permiso | `src/app/App.tsx:257-258` (`ALL_ROLES`); `src/features/orders/pages/CatalogProductFormPage.tsx:20-91` (sin `useRBAC`) | alta | Exigir `edit_catalog` en la ruta (`allowedRoles` o `ForbiddenPage`) y en la página; el servidor sigue decidiendo | S | corregido en la página: `CatalogProductFormPage.tsx` (`useRBAC().checkPermission('edit_catalog')` y estado «sin permiso» con foco al h1 y retorno). **Transversal pendiente:** `App.tsx:257-258` sigue con `ALL_ROLES` |
| R10-CO-03 | 5 Reutilización / permisos | `src/features/bookings/pages/Bookings.tsx:38-39`; `src/features/bookings/pages/BookingDetail.tsx:172`; `src/features/bookings/api/bookings.constants.ts:19`; `src/features/bookings/model/setup.constants.ts:2` | media | Sustituir listas de roles locales por `checkPermission`/`can()` con permisos del catálogo `shared/permissions` (declarar los de reservas si faltan) | M | pendiente: `PermissionAction` (`shared/entitlements`) no declara acciones de reservas y `App.tsx:106` repite la lista; exige tocar `shared/entitlements` y `App.tsx` (ver transversales) |
| R10-CO-04 | 4 Estados / transición | `src/features/bookings/pages/Bookings.tsx:116` (`entitlements !== null`) | media | Usar el `isLoading` de `useSubscription` y mostrar el esqueleto de cabecera y pestañas mientras tanto; montar la agenda solo con la función confirmada | S | corregido: `Bookings.tsx` (`isLoading` de `useSubscription` con esqueleto de cabecera; agenda solo tras confirmar el plan) |
| R10-CO-05 | 2 Prevención de errores / P3 | `src/features/bookings/pages/BookingNew.tsx:65-67,201` (sin guarda); `src/features/orders/components/CatalogProductForm.tsx:115-122` (solo confirma en «Cancelar») | media | Envolver ambos formularios con `UnsavedChangesGuard` (`shared/ui/organisms`) y retirar la confirmación manual duplicada | M | corregido: `BookingNew.tsx` y `CatalogProductFormPage.tsx` con `UnsavedChangesGuard` (navegación tras guardar en un efecto); `CatalogProductForm.tsx` sin confirmación manual (`onDirtyChange`); claves `catalog.discard*` sustituidas |
| R10-CO-06 | 4 Rutas / título (probable) | `src/features/orders/pages/OrderDetail.tsx:34-37`; `src/features/orders/pages/CatalogProductDetail.tsx:60-63`; `src/features/bookings/pages/BookingDetail.tsx:54`; `src/app/hooks/useRouteFocusAndTitle.ts:73-77` | media | Reflejar el título dinámico mediante el parámetro `customTitle` del hook (o un hook `useDetailTitle` en `shared`) para que un único lugar escriba `document.title`. Confirmar en navegador | M | pendiente: el único escritor está en `src/app/hooks/useRouteFocusAndTitle.ts` (fuera del alcance); sin confirmar en navegador |
| R10-CO-07 | 4 Carga (patrón `role="status"`) | `src/features/onboarding/components/OnboardingChecklist.tsx:21-30` (esqueleto `aria-hidden` sin `role="status"`); `src/features/onboarding/pages/WelcomePage.tsx:60-64` (sin `aria-busy`) | media | Envolver en un único `role="status" aria-busy` con texto `sr-only` «Cargando» en la checklist (con prop para no duplicarlo dentro del dashboard); añadir `aria-busy` en Welcome | S | corregido: `OnboardingChecklist.tsx` (`role="status" aria-busy` fuera del panel; en `compact` lo cubre el dashboard), `WelcomePage.tsx` (`aria-busy`) |
| R10-CO-08 | 4 Feedback / 5 Reutilización | `src/features/orders/pages/Catalog.tsx:258-267`; `src/features/orders/components/RefundOrderDialog.tsx` (`useToast`); `src/features/bookings/components/setup/ServicesPanel.tsx:221`, `ProfessionalsPanel.tsx:155`, `WaitlistPanel.tsx:88` | media | Unificar en `useToast` (éxito) y mantener `role="alert"` solo para errores persistentes; registrar el patrón en 1F | M | pendiente: tamaño M repartido en 5 pantallas y exige decidir el patrón en 1F (toast frente a aviso); queda para R10 siguiente |
| R10-CO-09 | 5 Tablas / reutilización | `src/features/dashboard/components/SalesChart.tsx:109` (`Table` dentro de `div overflow-auto`); `:60-67` (grupo de `IconButton` a mano) | media | Quitar el contenedor con scroll (limitar filas o usar `max-h` propio de `Table`); sustituir el grupo por `SegmentedControl semantics="pressed"` o `ViewModeToggle` | S | corregido: `SalesChart.tsx` (`SegmentedControl semantics="pressed"`, `Table` sin contenedor propio con `CHART_TABLE_CONTAINER_CLASS` en `chart.constants.ts`) |
| R10-CO-10 | 3 Divulgación / una señal | `src/features/dashboard/pages/Dashboard.tsx:47-62` (vacío) con `:64-107` (KPIs siempre) | media | Con `isEmpty` mostrar solo el vacío con su acción y ocultar KPIs, o dejar KPIs y quitar el vacío; decidir un único comportamiento | S | corregido: `Dashboard.tsx` (con `isEmpty` solo el vacío; KPIs y medidor de uso ocultos) |
| R10-CO-11 | 5 Una señal, un significado | `src/features/orders/pages/CatalogProductDetail.tsx:155,293-294`; `src/features/health/pages/AppHealth.tsx:59-65,95-137`; `AppHealth.tsx:29-33,155-156` | media | Quitar la fila «Estado» del resumen del producto; fusionar resumen y tarjeta «Conexión» en una señal; retirar «Carga de página» o medirla por navegación de ruta | S | corregido: `CatalogProductDetail.tsx` (sin fila «Estado»), `AppHealth.tsx` (sin tarjeta «Conexión» ni «Carga de página»; el resumen es la única señal de conexión) |
| R10-CO-12 | 1F Textos (título vs botón) | `src/features/bookings/pages/Bookings.tsx:134` y `src/features/bookings/pages/BookingNew.tsx:152` (`bookingsNew.title`) | baja | Botón en verbo («Crear reserva», clave nueva) y mantener el título en sustantivo | S | corregido: `Bookings.tsx` (botón «Crear reserva», clave `bookings.createBooking`); título en sustantivo |
| R10-CO-13 | 5 Encabezados/patrón P2 | `src/features/orders/pages/OrderDetail.tsx:115-125`; `CatalogProductDetail.tsx:100-115`; `CatalogProductFormPage.tsx:50-69`; `BookingDetail.tsx:70-80` | baja | Extraer un `DetailErrorState` compartido (3 o más pantallas) con `DetailHeader` o h1 enfocado, un solo título, `BackButton` y ancho uniforme | M | pendiente: exige componente nuevo en `shared/ui` (fuera del alcance) |
| R10-CO-14 | 4 Carga (dimensiones finales) | `src/features/bookings/components/BookingsList.tsx:128-134` frente a `:206` (tarjetas `entity`) | baja | Esqueleto condicionado por `isTableAvailable`, como `Orders.tsx:137-149` | S | corregido: `BookingsList.tsx` (esqueleto de filas en tabla y de tarjetas `entity` por debajo de `lg`) |
| R10-CO-15 | 5 Contador honesto | `src/features/orders/pages/Orders.tsx:125`; `BookingsList.tsx:119`; `PaymentIncidents.tsx:74` frente a `Catalog.tsx:284` | baja | Exponer el total del contrato cuando exista o indicar «+» con `hasNextPage` | S | pendiente: depende de que el contrato exponga el total en pedidos, reservas e incidentes (decisión de contrato) |
| R10-CO-16 | 1 Clics / acción sugerida | `src/features/bookings/components/BookingsList.tsx:174-182` | baja | En vacío sin filtros, ofrecer «Crear reserva» si hay permiso, y el catálogo como segunda opción | S | corregido: `BookingsList.tsx` (prop `canCreate`) y `Bookings.tsx`: el vacío sin filtros ofrece «Crear reserva» con permiso |
| R10-CO-17 | Privacidad (a decidir) | `src/features/orders/pages/OrderDetail.tsx:165,177-183`; `src/features/bookings/pages/BookingDetail.tsx:151` | baja | Decidir si nombre y dirección se enmascaran según `see_full_pii`; registrar la decisión en `docs/decisiones.md` | S | pendiente: decisión de producto sobre qué datos cubre `see_full_pii` |
| R10-CO-18 | Tipografía / tokens | `BookingCalendar.tsx:230,276,286` (10 px); `AppHealth.tsx:116,195` (11 y 10 px); `SetupGuideMenuLink.tsx:21` (11 px) | baja | Usar la escala de texto del sistema (mínimo 12 px) | S | corregido: `BookingCalendar.tsx`, `AppHealth.tsx`, `SetupGuideMenuLink.tsx` (`text-xs`, 12 px) |
| R10-CO-19 | 4 Fechas (Intl) | `SalesChart.tsx:21,122`; `ChartTooltip.tsx:18` (`new Date('…T12:00:00')` en local) | baja | Formatear la clave `YYYY-MM-DD` con un helper de `shared/i18n` que fije America/Bogota sin pasar por hora local | S | corregido: `chartDate.ts` (mediodía en UTC-5, Bogotá sin horario de verano) usado en `SalesChart.tsx` y `ChartTooltip.tsx` |
| R10-CO-20 | Gráficas / color | `src/features/dashboard/components/chart.constants.ts:2-3` (dos series, solo tono) | baja | Distinguir por trazo o marcador además del tono; verificar AA (NO COMPROBADO) | S | pendiente: exige decisión de diseño (trazo o marcador) y medir contraste en navegador |
| R10-CO-21 | Responsive | `src/features/health/pages/AppHealth.tsx:127` (3 tarjetas en `entity` de 4 columnas) | baja | Usar `metrics`/receta con 3 elementos o añadir un cuarto dato real | S | desviación aceptada: tras retirar dos tarjetas queda una sola (tiempo real) en la receta `entity`; no se inventa un dato para llenar columnas |
| R10-CO-22 | Iconografía / títulos | `OrderDetail.tsx:158,189,244,274`; `CatalogProductDetail.tsx:198-275` (`h2` con icono decorativo) | baja | Quitar el icono de los títulos de tarjeta o dejarlo como desviación documentada | S | desviación aceptada: el icono de las tarjetas de ficha es funcional y decorativo (`aria-hidden`); el título de pantalla sí va sin icono |

## Propuesta de Mejora (Accionable)

**Orden sugerido:** primero lo que daña la tarea principal, luego la coherencia.

1. **Catálogo (R10-CO-01, 02):** es la correción de mayor valor.
   - Mantener la barra de filtros montada durante la recarga, con `keepPreviousData`. El esqueleto cubre solo el cuerpo y usa `isLoading` de `ListToolbar`.
   - Proteger alta y edición con el permiso `edit_catalog`. Estado «sin permiso» con `ForbiddenPage` y retorno al catálogo.
2. **Reservas (R10-CO-03, 04, 05, 12, 16):**
   - Migrar a permisos de `shared/permissions`.
   - Esperar entitlements antes de decidir entre agenda y puerta de plan.
   - Añadir `UnsavedChangesGuard` a `BookingNew` y al formulario de producto.
   - Cambiar el botón a verbo y ofrecer «Crear reserva» en el vacío.
3. **Títulos y carga (R10-CO-06, 07, 14):**
   - Un único escritor de `document.title` para rutas dinámicas.
   - Contenedor `role="status"` único en la checklist.
   - Esqueletos con la forma final.
4. **Feedback unificado (R10-CO-08):** éxito por `useToast`, errores persistentes en línea. Actualizar 1F con el patrón elegido.
5. **Dashboard y salud (R10-CO-09, 10, 11, 19, 20, 21):**
   - `SegmentedControl` para gráfica/tabla y `Table` sin contenedor de scroll.
   - Un solo estado en el vacío.
   - Una señal de conexión.
   - Fechas Bogotá.
   - Distinguir series sin depender solo del tono.
6. **Compartido (R10-CO-13):** `DetailErrorState` en `shared/ui` (hay 4 pantallas que lo usan, cumple el umbral de 2). Añadirlo al catálogo `/ui` y al inventario.
7. **Verificación pendiente de navegador:** recorrer a 360, 640, 768, 1024, 1280 y 1536 px las pantallas del área, confirmar R10-CO-06 y medir contraste (series de la gráfica, insignias) en claro y oscuro.

## Desviaciones aceptadas

- **Sin conexión por pantalla (R10-CO-18, ver punto 18 de fricción):** el aviso global de `Layout`/`OnboardingLayout` cubre todas las pantallas del panel. Dashboard y Salud añaden aviso propio porque su contenido depende de ello. Se deja como está.
- **Barra de progreso con `style={{ width }}`:** `OnboardingChecklist.tsx:107` es un valor calculado, permitido por la regla de estilos (CSSOM solo para valores calculados).
- **Tabla de catálogo solo desde `xl`:** `Catalog.tsx:69` y `PaymentIncidents.tsx:28` (9 y 6 columnas) usan `XL_MEDIA_QUERY` por falta de ancho útil a `lg`. Está documentado en el código; es una excepción justificada de la regla «`lg`/`xl` según columnas».
- **`WelcomePage` y `OnboardingPage` con `h1` propio centrado:** pantallas de onboarding en layout sin `PageHeader`, con foco al h1. Aceptable porque no son pantallas de índice.
- **Búsqueda con `replace` y filtros en la URL; vista con `usePersistentSelection`:** conformes con las preferencias de interfaz.
- **Importar/Exportar en el `PageHeader` de pedidos y catálogo:** son acciones transversales del área (P8), no de la barra de listado.

## Resultado de la corrección

Agente 5 con apoyo del agente 6. Corregidos 13 de 22; pendientes 7; 2 desviaciones aceptadas.

| Severidad | Corregidos | Pendientes / desviaciones |
|---|---|---|
| Alta (2) | CO-01, CO-02 (la página; la ruta es transversal) | ninguno |
| Media (9) | CO-04, 05, 07, 09, 10, 11 | CO-03, 06, 08 (pendientes) |
| Baja (11) | CO-12, 14, 16, 18, 19 | CO-13, 15, 17, 20 (pendientes); CO-21, 22 (desviación aceptada) |

**Transversales pendientes (fuera de los archivos de esta tarea):**

- `src/app/App.tsx:257-258`: `catalogNew` y `catalogProductEdit` deben pasar de `ALL_ROLES` a los roles que pueden editar el catálogo (todos salvo `viewer`), o mostrar `ForbiddenPage`. La página ya muestra «sin permiso».
- `src/app/App.tsx:106` y `src/shared/entitlements` (CO-03): declarar `manage_bookings` y `manage_booking_setup` en `PermissionAction` y en `evaluatePermission`, y usar `can()` en `Bookings.tsx`, `BookingDetail.tsx` y la ruta `bookingNew`; luego retirar `BOOKING_WRITE_ROLES` y `SETUP_WRITE_ROLES`.
- `src/app/hooks/useRouteFocusAndTitle.ts:73-77` (CO-06): aceptar el título dinámico (`customTitle`) para que un solo lugar escriba `document.title`.
- `shared/ui` (CO-13): `DetailErrorState` compartido.
- Prueba `src/shared/i18n/__tests__/locale-parity.test.ts`: falla por el tope de claves sin traducir (4738 frente a 4704) por claves de otras áreas; en esta tarea el balance de claves es neutro (3 añadidas, 3 sustituidas).

**Pruebas:** nuevas o ajustadas en `catalog-list-page`, `catalog-product-form-page`, `catalog-master-detail`, `booking-new-page`, `bookings-panel`, `dashboard-page` y `orders-expanded`. Sin comprobar en navegador (recorrido a 6 anchos pendiente).

## Ola 2 (2026-11-21)
Los transversales y hallazgos que esta ola dejó pendientes se trataron en: R10-ola2-A.md (CO-02 ruta de alta/edición por permiso, CO-03 permisos de reservas, CO-06 título dinámico) y R10-ola2-B.md (CO-13 `DetailStateView`). Las filas de la matriz de arriba cuyo id aparece allí cambian a «corregido (ola 2)»; el estado detallado de cada una está en esos informes.
