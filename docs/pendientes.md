# Pendientes de front (consolidado)

Índice de lo que falta, sacado de `docs/sesiones/*.md` (sesiones 12D a 46 y serie OC) el 2026-11-10. No registra decisiones: esas viven en `docs/decisiones.md` y `docs/backend/decisiones.md`. Cuando un pendiente se cierre, se borra de aquí y se anota en la sesión correspondiente.

Estado de partida (2026-11-10): `npm run typecheck` y `npm run lint` sin errores. Los avisos de `boundaries` son de configuración del plugin, no del código.

## Prioridad

1. Cerrar el trabajo de políticas de la tienda (en edición, no tocar sin su autor).
2. Recorrido de anchos (360, 640, 768, 1024, 1280, 1536 px) de lo que nunca se vio en navegador.
3. Plantillas por documento de la tienda: colección, búsqueda, carrito y 404.
4. Reservas (agenda, profesionales, servicios, lista de espera), cuando se apruebe el contrato 0.3.0.
5. Textos y decisiones que debe aportar la gente (sección C).

## A. Construcción de front

| Tema | Falta | Origen |
|---|---|---|
| Plantillas por documento | Colección, búsqueda, carrito y 404; conversión de tiendas legadas; mapeo de la IA de sugerencias a secciones | OC16, OC17 |
| Reservas | Ficha, confirmación, agenda con lista y calendario, profesionales, servicios, lista de espera y ajustes; `booking_event` y `waitlist_event` en el chat; simular `GET /events` | 36, 37 |
| Promociones y cupones | UI (falta contrato) | 41 |
| Lote S6 | Auditar Ayuda, Salud, 404, sin permiso y Design System | 38 |
| Tienda | Montar `OfflinePage` y su ruta; ruta propia de catálogo («Ver todos» cae en `/search`); historial del asesor al reabrir; 404 propio de la tienda; confirmación que distinga 404 de red; botón de compra fijo en móvil en la ficha | OC12, OC5, OC15, OC11, 30 |
| Asistente | Tabla de atributos en comparación; enviar contexto de producto y carrito | 18 |
| Checkout | Analítica `purchase`; casilla de términos | 12E |
| Mi tienda | Dónde se configuran entrega, pago y producto visible; bloquear salida con cambios sin guardar | OC13, 29 |
| Login | Cuenta atrás de `Retry-After` en el paso de contraseña | 31 |
| Planes | Estado «sin conexión» propio; cambio de periodo al cambiar de plan (backend) | 27 |
| Datos | Migrar importar/exportar productos al motor de trabajos; decidir si `import_rows_per_job` se muestra | 22 |
| Contactos | Crear contacto no inicia conversación (sin endpoint); `NewLeadModal` (sin endpoint) | 18, 17 |
| Canales | Quitar una integración (hoy `PATCH status`, sin `DELETE`) | 25 |

## B. Mejoras y refactor

- `shared/ui`: `FiltersPanel` (chips traducidos y botón del sistema), `SearchBox` con valor inicial, contador de `CatalogListingLayout` con cursor, `LinkButton` con `href` absoluto (OC6, OC7, OC5, OC14).
- Candidato a `shared/ui`: botón con estilo de enlace del nombre de producto (28).
- Trinquete de rejillas: 18 archivos con columnas propias al cierre de la sesión 26; maquetas con anchos propios sin migrar (26).
- Auditoría `docs/auditorias/panel-design-system.md`: tablas, formularios, botones e imágenes crudos por migrar (26).
- Segunda pasada: `ProductModal` (333 líneas), `BotSimulator` (258) y secciones del formulario del bot (28, 29).
- Catálogo `/ui`: muestras en vivo de los componentes complejos del inventario (26).
- `PermissionsMatrix` a 360 px: valorar pestañas por rol (OC2).
- Onboarding: marcar pasos a mano es cambio de contrato; cambiar el correo obliga a reescribir los datos (OC4).
- Salud: «Carga de la aplicación» mide la navegación inicial; umbral fijo de 1.500 ms; sin reintento por servicio (OC3).
- Barra lateral: tarjeta de suscripción y aviso de prueba repetidos en escritorio (decisión de producto); claves i18n sin uso de la antigua guía (41).
- Vista previa de la tienda: fijar tema claro dentro del contenedor (36).
- Anuncio de carga de `UsageSummary` y `AttentionList` (39).
- Roles desconocidos sin etiqueta (OC10).
- Aviso de React Compiler por `watch()` en `BusinessRulesSection` y `GuardrailsSection` (19).
- Deuda técnica (verificada 2026-11-21, R9): ya no hay `@ts-nocheck` en `src/mocks/validator.ts` ni `any` en `src/mocks/browser.ts`, y no existe `openapi.yaml` en la raíz (el contrato está en `api/openapi.yaml`). Siguen apagados `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes` (86 errores cada uno; ver decisiones R9/H-15).
- i18n `en-US`: faltan `designSystem`, `dataTransfer`, `banner`, `trialStatus`, `dashboard.chart.summary`, `rangeLabel`, offline y onboarding (39, 40, 23, 20).

## A2. Recorrido de anchos sin hacer

Corrida automatizada 2026-11-10 (Chromium): `responsive-panel` 6/6 (tras ajustar el selector del `h1`, que en el editor del bot vive en el banner), `appearance-editor-responsive` y `storefront-pages-responsive` en verde. `storefront-responsive.spec.ts` falló porque la estructura editorial usaba la rejilla `plans`; se cambió a `catalog` y pasa (decisión 2026-11-10 en `decisiones.md`). Esto cubre solo desbordamiento horizontal y columnas; no sustituye el recorrido visual de los puntos siguientes.

- Panel: 640, 768, 1024 y 1536 px del panel y del editor de imagen (46).
- Integraciones: 640, 768, 1024 y 1536 px; errores de red y permisos; rechazos de guía y factura; «Reintentar la factura» (44).
- Editor de apariencia: iframe con scroll y cambio de dispositivo en la hoja móvil (43).
- Conversaciones: `ConversationDetailSkeleton`, `useFitViewportHeight`, barra que pasa a columna en 768 px (34, 35).
- Tipografías de la tienda: cada par a los 6 anchos (36).
- Esqueletos a 360 y 1536 px y axe (39); esqueleto de la landing (38).
- Mantenimiento contra un 503 real; Firefox y WebKit (41).
- Sesiones 23 y 24 a 360 px; 25 a los 6 anchos; 20, encabezado móvil con `BusinessSwitcher`; ficha por documento (OC17).
- Especificaciones existentes: `e2e/responsive-panel.spec.ts`, `e2e/storefront-responsive.spec.ts`, `e2e/storefront-pages-responsive.spec.ts`.

## A3. Pruebas

- Escribir las pruebas nuevas de la sesión 46 y actualizar las de apariencia (43), cuando se acuerden los criterios.
- Confirmar que siguen fallando o ya pasan: 3 de `store-settings-appearance.test.tsx` (OC15) y 7 archivos ajenos a la Fase 2 (OC16).

## C. Lo aporta la gente

- Textos legales: Términos con prueba de 14 días (vigente: 3), fecha de última actualización, datos del vendedor, declaración de autorización de importación, texto de IVA (OC8, OC9, 24, 21).
- `banner.trialExpiredDesc` habla de «plan gratuito» (20).
- Cifras de métricas y ROI de la landing (OC14).
- `docs/trial.md` frente al mock: Pro 250.000 tokens y 7 días contra 5.000 mensajes y 14 días (19).
- Límites de longitud, canales válidos y límites de importación (22, 24).
- Dominios reales de `paymentConfig.ts` (18).
- Riesgo legal de no exportar tras vencer la prueba (22).
- Transparencia de IA sin la nota bajo el campo del asesor (46).
- Productos de pedidos importados sin enlace al catálogo; totales del contacto tras importar (24).

## D. Backend

- Aprobar `assistant.chatStyle`, `assistantChatStyle`, `assistantAvatarUrl` (46) y el contrato `appearance` (36).
- Contrato de reservas 0.3.0 (36, 37); identidad publicada y producto por id 0.3.2 (OC15); `GET /catalog/products/{id}` (33).
- `POST /bot-config/simulate` y `bot.simulator.ai` (19); reglas del bot y recomendación solo del catálogo real.
- Transportadoras: confirmar campos con cada una; Alegra y Siigo: reenvío de factura rechazada y `GET` de estado DIAN; endpoints, cifrado, historial y webhooks (44).
- Confirmar códigos de «Canales e integraciones» (25); margen real con costos medidos (21).

## Avance 2026-11-10: plantillas por documento
- Hecho: categoría, búsqueda, 404 propio de la tienda y carrito (secciones del sistema `collection_listing`, `search_results`, `not_found_message`, `cart_contents`; tareas del editor; hooks `useStorePageTemplate` y `useStorefrontRenderContext`).
- Pruebas (criterios aprobados 2026-11-10): `os2-system-pages-{model,validation,renderer,editor}` (43 pruebas) y el e2e `storefront-pages-responsive` ampliado con 404, carrito y las cuatro plantillas (escenario `?mock=storetemplates`) a los 6 anchos.
- Recorrido visual desde el editor (2026-11-10, Chromium, 360/768/1280 px; capturas en la carpeta temporal de la sesión): crear las 4 plantillas, añadir una sección extra, ver la vista previa de categoría, búsqueda y carrito, sin desborde horizontal y sin errores de consola. Corregido: «Agregar sección» abría un diálogo vacío en búsqueda y carrito (ahora se apaga y explica) y a 360 px el interruptor se montaba sobre las flechas en las filas de sección (ahora los botones pasan a una segunda línea).
- Hecho (aprobado 2026-11-10): la vista previa sigue la tarea abierta (ficha, categoría, búsqueda, carrito y 404; inicio para inicio, secciones y anuncio) y monta el 404 de la tienda. Verificado en el navegador a 1280 px y en la hoja móvil a 360 px. Pruebas (criterios aprobados 2026-11-10): `store-preview-navigate-bridge` y `store-preview-follows-task` (puente, origen y ventana, ruta inicial, 404 y envío desde el editor; 30 pruebas con las vecinas).
- Falta: confirmar con backend que acepta las cuatro páginas nuevas (el contrato ya las declara).
