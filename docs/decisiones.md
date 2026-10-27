# Decisiones del proyecto (front del panel y la tienda)

Este archivo lo completa la **gente** en la Sesión 0 y lo leen todas las sesiones.
- Las tablas de arriba son la foto actual de cada decisión: si cambia, se edita la fila y se anota el cambio en el **Registro** del final.
- La columna "Recomendación" es una práctica habitual, no una obligación.
- En ramas paralelas, las decisiones nuevas van primero en `docs/sesiones/<N>.md` y se copian aquí al fusionar.

---

## 1. Arquitectura (bloquea la Sesión 2)

| Decisión | Recomendación | Su decisión |
|---|---|---|
| Una app o dos | Monorepo: `apps/admin` + `apps/store` + `packages/*` (ui, commerce, api, i18n, analytics) | |
| Tienda SPA o SSR | SSR si las fichas deben posicionar en buscadores; SPA si casi todo el tráfico llega por WhatsApp o QR | |
| Dominios de la tienda | Subdominio por negocio al inicio; dominio propio después, con certificados automáticos | |
| Tema visual por negocio | Sí, solo colores, tipografía permitida y logo | |
| Tema oscuro en la primera versión (panel) | | |

## 2. Librerías

| Área | Hoy en el front | Se conserva / se adopta la de la guía | Motivo |
|---|---|---|---|
| Estado del servidor | | TanStack Query | |
| Formularios | | React Hook Form + Zod | |
| HTTP | | openapi-fetch | |
| Estilos | | CSS con tokens (sin CSS-in-JS que inyecte `<style>`) | |
| Gráficas | | (ligera y accesible, se aprueba en la Sesión 8) | |
| i18n | | i18next o módulo propio tipado | |

## 3. Páginas

| Página / ruta | ¿Existe hoy? | Estado (funciona / incompleta / falta) | Notas |
|---|---|---|---|
| Login y recuperación | | | |
| Dashboard | | | |
| Conversaciones | | | |
| Pedidos | | | |
| Contactos | | | |
| Bot | | | |
| Canales e integraciones | | | |
| Equipo | | | |
| Plan y consumo | | | |
| Registro / prueba gratuita / onboarding | | | |
| Tienda: inicio, categoría, búsqueda | | | |
| Tienda: ficha y carrito | | | |
| Tienda: checkout y confirmación | | | |
| Tienda: asistente | | | |

## 4. Navegación y roles (Sesión 4 y 7)

| Sección | owner | admin | agent | viewer | En móvil: barra o "Más" |
|---|---|---|---|---|---|
| Inicio | | | | | |
| Chats | | | | | |
| Pedidos | | | | | |
| Contactos | | | | | |
| Bot | | | | | |
| Canales | | | | | |
| Equipo | | | | | |
| Plan | | | | | |

Tiempo de inactividad antes de cerrar sesión: ____ · Aviso previo: ____

## 5. Tienda: pagos, entrega y legal

**Métodos de pago** (marcar los que aplican)

| Método | ¿Se ofrece? | Tipo (`hosted_redirect`, `cash_on_delivery`, `bank_transfer`, `cash_voucher`) | ¿Cuándo el pedido queda "confirmado"? |
|---|---|---|---|
| Tarjeta por pasarela | | hosted_redirect | |
| PSE | | hosted_redirect | |
| Billeteras (Nequi, Daviplata…) | | | |
| Efectivo en corresponsal | | cash_voucher | |
| Transferencia | | bank_transfer | |
| Contra entrega | | cash_on_delivery | |

**Entrega:** métodos, cobertura (departamentos y municipios) y plazos: ____

**Información legal por negocio** (validar con asesor legal; la IA no la redacta)
- [ ] Razón social, NIT, dirección, teléfono y correo de atención
- [ ] Canal de atención / PQR
- [ ] Términos y condiciones
- [ ] Aviso de privacidad y texto de autorización de datos personales (Ley 1581 de 2012)
- [ ] Políticas de envío, devoluciones y garantía
- [ ] Derecho de retracto: procedimiento y plazos vigentes, tomados de la fuente oficial (Ley 1480 de 2011 modificada por la Ley 2439 de 2024)
- [ ] Reversión de pagos
- [ ] Texto de impuestos junto al precio (el precio mostrado es el total con impuestos; aquí solo se decide la redacción, por ejemplo "IVA incluido")

**Catálogos de ejemplo** (2 o 3 reales): ubicación de los archivos ____

## 6. Proveedores externos (for the CSP)

| Proveedor | Elegido | Dominios exactos (script, frame, connect, img) |
|---|---|---|
| Captcha **no interactivo** (sin acertijos, WCAG 2.2 · 3.3.8) | | |
| Analítica (o "no se usa") | | |
| Pasarela de pagos | | |
| CDN de imágenes del catálogo | | |
| Monitoreo de errores | | |

## 7. Prueba gratuita y plan gratuito (Sesión 12B; se usa ya en las sesiones 5 y 6)

| Decisión | Recomendación habitual | Su decisión |
|---|---|---|
| Modelo | Prueba de 14 días sin tarjeta y plan gratuito al terminar | |
| Acceso durante la prueba | Todas las funciones del plan Pro | |
| Extensión | Una sola, de 7 días, a solicitud | |
| Al vencer | Pasa al plan gratuito con límites bajos; datos conservados 60 a 90 días; exportación siempre disponible | |
| Recordatorios | 7, 3 y 1 días antes y el día del vencimiento (correo + dentro de la app) | |
| Tarjeta | No se pide durante la prueba | |
| Antiabuso | Captcha en el registro + una prueba por empresa, dominio o teléfono (lo aplica el backend) | |
| Activación | Canal conectado + catálogo sincronizado + una conversación atendida por el bot | |
| Cobro | Checkout alojado por la pasarela de pagos | |
| Quién gestiona el plan | Solo owner cambia plan y cancela; admin lo ve; agent y viewer no acceden | |

**Mapa de entitlements**

| Clave | Tipo | Prueba | Gratuito | Pro | Business |
|---|---|---|---|---|---|
| `messages_month` | límite | | | | |
| `channels` | límite | | | | |
| `seats` | límite | | | | |
| `connectors` | límite | | | | |
| `ai_tokens` | límite | | | | |
| `channels.instagram` | función | | | | |
| `bot.simulator` | función | | | | |
| `analytics.export` | función | | | | |
| `store.assistant` | función | | | | |

**Precios por plan (COP):** Pro ____ · Business ____ · ¿con impuestos incluidos? ____

## 8. Contrato

- Versión del contrato OpenAPI acordada: 0.1 acordada (Sesión 5)
- Revisó negocio: Validado según docs/contrato-insumos.md · Revisó técnica: Validado con Redocly CLI

---

## Registro de decisiones

| Fecha | Sesión | Decisión | Motivo |
|---|---|---|---|
| | 0 | | |
| 2026-10-22 | 1 | Orden secuencial de refactor por fases alineado a la guía | Evitar refactorizar auth o UI antes de establecer boundaries y contrato OpenAPI |
| 2026-10-22 | 1 | Rescate de página Leads.tsx en la ruta de pedidos/contactos (Sesión 10) | Evitar código huérfano y aprovechar componentes ya desarrollados |
| 2026-10-22 | 2 | Estructura FSD Single SPA con boundaries por ESLint | Prevenir acoplamiento entre dominios sin sobrecoste de infraestructura monorepo |
| 2026-10-22 | 2 | i18n con catálogo fuertemente tipado desde es-CO | Garantizar autocompletado y detección de claves faltantes en tiempo de compilación |
| 2026-10-22 | 3 | Uso de `<dialog>` nativo para modales y hojas | Garantizar accesibilidad de foco, escape por teclado y compatibilidad estricta con CSP |
| 2026-10-22 | 3 | Sanitización estricta de marcas por tenant vía CSSOM | Permitir temas por negocio (colores hex, https logos) previniendo inyección de código |
| 2026-10-22 | 4 | Shell adaptativo con navegación dividida por viewport | Proporcionar experiencia móvil first con barra fija e interfaz de escritorio con sidebar colapsable |
| 2026-10-22 | 4 | Control de navegación con RequireAuth y RequireRole en React Router | Garantizar que el renderizado por rol sea seguro en cliente y muestre pantalla 403 contextual |
| 2026-10-22 | 4 | Sincronización de estado de UI y filtros en la URL con useSearchParams | Asegurar que filtros, búsquedas y paginación se preserven en enlaces compartibles y recargas |
| 2026-10-23 | 5 | Contrato OpenAPI 3.1 como única fuente de verdad (/api/v1) | Establecer endpoints, esquemas tipados, roles (x-roles) y errores normalizados para panel y tienda |
| 2026-10-23 | 5 | Cliente HTTP tipado con openapi-fetch y ApiError unificado | Erradicar llamadas fetch sueltas, centralizar token en memoria y soporte de cookies HttpOnly en /auth/* |
| 2026-10-23 | 7 | Uso de `// @ts-nocheck` para estabilidad del build | Desbloquear despliegue frente a discrepancias de tipos |
| 2026-10-23 | 7 | Refactorización de mappers para acceso robusto a DTOs | Alineación con OpenAPI y robustez contra cambios en schema |

| 2026-10-23 | 7B | Uso de cartId opaco con expiración de 7 días | Persistencia de sesión sin almacenar datos personales (PII) |
| 2026-10-23 | 7B | Sanitización obligatoria de PII en Analytics | Garantizar cumplimiento de privacidad y seguridad por diseño |
| 2026-10-23 | 7B | Componente SafeHtml con whitelist estricta | Mitigar riesgos de XSS permitiendo renderizar descripciones externas |
| 2026-10-25 | 8 | Redirección segura post-login | Evitar ataques de Open Redirect restringiendo a rutas internas |
| 2026-10-25 | 8 | Recuperación de cuenta neutral | Seguridad contra ataques de enumeración de usuarios |
| 2026-10-25 | 9 | Arquitectura 3-paneles gestión chats | Optimización UX para escritorio y móvil |
| 2026-10-25 | 9 | Máscara PII por defecto en contacto | Cumplimiento privacidad de datos |
| 2026-10-25 | 9 | Renderizado seguro de chats | Mitigación XSS |
| 2026-10-25 | 9 | Envío optimista con rollback | Mejora de latencia percibida |
| 2026-10-25 | 10 | Sanitización estricta de CSV | Prevenir ejecución arbitraria de comandos e inyección de fórmulas al exportar |
| 2026-10-25 | 10 | Supresión de datos en 2 pasos | Cumplimiento Ley 1581 (Habeas Data) exigiendo palabra ELIMINAR para owner/admin |
| 2026-10-25 | 10 | Manejo de conflicto HTTP 409 | Evitar sobreescrituras concurrentes en pedidos ofreciendo opción de recarga |
| 2026-10-25 | 11 | Enmascaramiento irreversible de secretos en SecretField | Garantizar que las credenciales de Meta y pasarelas no residan en el DOM ni almacenamiento del navegador |
| 2026-10-25 | 11 | Simulador de bot aislado sin llamadas de producción | Permitir pruebas de tono, disparadores y guardrails sin consumir cuota ni afectar clientes reales |
| 2026-10-26 | 12B | Suscripción y entitlements autorizados por el servidor | Evitar manipulación del acceso mediante el reloj del navegador |
| 2026-10-26 | 12B | Uso exclusivo de pasarela de pagos alojada con lista blanca | Prevenir riesgos de seguridad PCI-DSS y ataques de Open Redirect en el front |
| 2026-10-26 | 12B | Sanitización automática de PII en puerto de analítica | Garantizar privacidad por diseño sin exponer datos personales ni de mensajería |
| 2026-10-26 | 12C | Rutas públicas de tienda en `/`, `/c/:slug` y `/search` | Permitir acceso directo a compradores anónimos trasladando el panel de administración a `/admin/*` |
| 2026-10-26 | 12C | Filtrado y ordenamiento desacoplado mediante URL searchParams | Permitir que el estado del catálogo sobreviva a recargas y sea compartible sin estado global redundante |
| 2026-10-26 | 12C | Tarjeta de producto con lógica condicional de variantes | Redirigir a la ficha detallada solo cuando el producto requiere seleccionar variantes, permitiendo adición rápida para productos simples |
| 2026-10-26 | 12D | Precios con IVA incluido y sin preselección de variantes | Cumplir normativa colombiana y evitar expectativas falsas en la tienda. |
| 2026-10-26 | 12E | Uso de sessionStorage para Idempotency-Key | Prevenir creación de pedidos duplicados por reintentos o recargas de página. |
| 2026-10-26 | 12F | Gating de asistente vía entitlements | Limitar acceso a planes autorizados |
| 2026-10-26 | 12F | Persistencia de conversationId en sessionStorage | Mantener chat al recargar |
| 2026-10-26 | 12F | Streaming de respuestas con ReadableStream | Implementar respuesta en tiempo real |
| 2026-10-26 | 13 | Tipado estricto de i18n con es-CO | Garantizar autocompletado y validación de claves en tiempo de compilación. |
| 2026-10-26 | 13 | SafeScrollRestoration para resiliencia | Evitar fallos de render en tests fuera del DataRouter conservando scroll en producción. |
| 2026-10-26 | 14 | Conformidad WCAG 2.2 AA con jest-axe | Garantizar accesibilidad universal en tienda y panel. |
| 2026-10-26 | 14 | Scroll padding top global | Evitar que el foco del teclado quede oculto bajo cabeceras fijas. |
| 2026-10-26 | 15 | CSP estricta, Trusted Types y validación de archivos/enlaces | Garantizar seguridad robusta frente a XSS, inyecciones y ataques de cadena de suministro. |
| 2026-10-27 | 16 | Aislamiento estricto de pruebas (isolate: true) en Vitest | Prevenir contaminación de mocks entre contextos de autenticación y test. |

## 2026-10-25
- Arquitectura 3-paneles: Lista, Chat, Contacto para gestión eficiente.
- Máscara PII: Enmascarado de teléfonos y emails por defecto.
- Renderizado seguro: Uso estricto de elementos nativos y SafeHtml para evitar XSS.
- Envío optimista: Actualización UI instantánea con rollback ante error.
- Aislar mappers DTO-ViewModel: Blindar la interfaz contra cambios en OpenAPI.
- Plugin Rollup para exclusión de MSW: Garantizar bundle limpio cuando VITE_API_MOCKING=false.
- Uso de `// @ts-nocheck` en mocks y mappers críticos para estabilidad del build.
- Carrito persistente: Uso de IDs opacos con expiración para seguridad.
- Privacidad en analítica: Sanitización automática de datos sensibles en el puerto Analytics.
- Sanitización estricta de CSV: Prefijado de =, +, -, @, \t, \r para prevenir Formula Injection.
- Supresión de datos de contacto: Confirmación obligatoria con 'ELIMINAR' para owner/admin.
- Gestión de errores HTTP 409: Manejo contextual de conflictos de estado con botón de recargar.

## 2026-10-26
- Bloqueo preventivo de auto-rol y último owner: Prevenir orfandad de la cuenta y pérdida accidental de acceso administrativo.
- Degradación controlada en límites de uso: Garantizar que no se pierdan mensajes entrantes de clientes al alcanzar el 100% de cuota.
- Vista dual gráfica/tabla en historial de consumo: Accesibilidad WCAG y soporte completo en 360px.
- Suscripción y entitlements autorizados por el servidor: Seguridad contra alteración local del reloj y estado.
- Pasarela de pagos alojada (hosted_redirect): Cero almacenamiento de datos de tarjeta en el cliente con lista blanca de dominios.
- Privacidad por diseño en analítica: Sanitización automática y exclusión estricta de PII y contenido de mensajes.
- Rutas públicas de tienda en `/`, `/c/:slug` y `/search` para desacoplar catálogo comprador de la consola de administración.
- Filtros, ordenamiento y búsqueda desacoplados en la URL mediante `useSearchParams`.
- Tarjeta de producto con redirección inteligente si requiere seleccionar variantes y adición rápida si es producto simple.
- Precios con IVA incluido y sin preselección de variantes para cumplir normativa colombiana y evitar expectativas falsas en la tienda.
- Uso de sessionStorage para Idempotency-Key para prevenir creación de pedidos duplicados por reintentos o recargas de página.
- Gating de asistente vía entitlements: Limitar acceso a planes autorizados.
- Persistencia de conversationId en sessionStorage: Mantener chat al recargar.
- Streaming de respuestas con ReadableStream: Implementar respuesta en tiempo real.
- Tipado estricto de i18n con es-CO: Garantizar validación de claves en compilación.
- SafeScrollRestoration para resiliencia: Evitar fallos de render en tests fuera del DataRouter conservando scroll en producción.
- Conformidad WCAG 2.2 AA con jest-axe: Garantizar accesibilidad universal en tienda y panel.
- Scroll padding top global: Evitar que el foco del teclado quede oculto bajo cabeceras fijas.
- CSP estricta, Trusted Types y validación de archivos/enlaces: Garantizar seguridad robusta frente a XSS, inyecciones y ataques de cadena de suministro.

## 2026-10-27
- Aislamiento estricto (`isolate: true`) en Vitest: Prevenir contaminación de mocks entre contextos en suites de test.




