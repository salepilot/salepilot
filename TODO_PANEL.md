# TODO del panel administrativo

Registro de módulos administrativos requeridos para cerrar el panel de SalePilot.
Fuente de verdad del contrato: [`api/openapi.yaml`](api/openapi.yaml). Decisiones de producto y
front: [`docs/decisiones.md`](docs/decisiones.md). Reglas de trabajo: [`CLAUDE.md`](CLAUDE.md).

- **Fecha:** 2026-10-29
- **Alcance:** panel privado (no incluye la tienda pública).
- **Estado:** `Hecho` · `Parcial` · `Pendiente` · `Bloqueado por contrato`
- **Prioridad:** `P0` imprescindible para vender · `P1` necesario para operar · `P2` mejora

## 1. Resumen

| # | Módulo | Ruta del panel | Estado | Prioridad |
|---|--------|----------------|--------|-----------|
| 0 | Gestión multi-tienda | Selector de negocio/tienda | Pendiente | P1 |
| 1 | Inicio / métricas | `/panel` | Parcial | P1 |
| 2 | Catálogo | `/panel/catalogo` | Parcial | P0 |
| 3 | Pedidos | `/panel/pedidos` | Parcial | P0 |
| 4 | Conversaciones | `/panel/conversaciones` | Parcial | P0 |
| 5 | Contactos | `/panel/contactos` | Parcial | P1 |
| 6 | Bot de ventas | `/panel/bot` | Parcial | P0 |
| 7 | Canales e integraciones | `/panel/configuracion` | Parcial | P0 |
| 8 | Mi tienda (datos, publicación y branding) | `/panel/mi-tienda` | Parcial | P0 |
| 9 | Equipo y roles | `/panel/equipo` | Parcial | P1 |
| 10 | Plan y facturación | `/panel/suscripcion` | Parcial | P0 |
| 11 | Onboarding | `/panel/onboarding` | Parcial | P1 |
| 12 | Cuenta y seguridad | `/panel/acceso` | Parcial | P1 |
| 13 | Salud de la aplicación | `/panel/salud` | Parcial | P2 |
| 14 | Legal y consentimiento | `/legal/*` | Parcial | P1 |

## 2. Módulos

### 2.0 Gestión multi-tienda — Pendiente · P1

**Objetivo:** que una persona con varios negocios/tiendas vea y administre el correcto sin mezclar
datos ni branding.

- [x] Sesión con `memberships` y `activeTenantId`; el panel lee el tenant activo del token.
- [x] Branding aislado por `store_id` en el contrato y en los mocks (`db.getStoreBranding`).
- [ ] `GET /stores` para listar las tiendas del tenant y resolver el `store_id` activo
  (**falta contrato**). Hoy el panel usa `user.tenantId` como `store_id` porque el modelo vigente
  es una tienda por negocio (ver `docs/decisiones.md`, 2026-10-28).
- [ ] Selector de tienda en el panel cuando exista más de una; recordar la última solo como id
  opaco en memoria o almacenamiento permitido.
- [x] Claves de caché por tienda: `['store-config', host]` separa la configuración pública por host/slug.
- [ ] Cambiar de tienda sin recargar y sin mostrar datos de la anterior (invalidar queries).
- [ ] Aislamiento de datos de negocio en todos los módulos, no solo en branding.

**Criterio de aceptación:** guardar el branding de una tienda no cambia otra; ninguna pantalla
muestra datos de una tienda ajena; el `store_id` enviado siempre es el activo.

### 2.1 Inicio / métricas — Parcial · P1

**Objetivo:** mostrar el pulso del negocio (ventas, conversaciones, pedidos y uso del plan) en una
sola pantalla.

- [x] Resumen por rango con `GET /metrics/summary`.
- [x] Tarjetas de KPI, estados de carga/error/vacío y reintento.
- [ ] Comparación contra el periodo anterior y variación porcentual explicada.
- [ ] Desglose por canal y por producto más vendido.
- [ ] Exportar el resumen (CSV) cuando el contrato lo defina.
- [ ] Alertas accionables: pedidos sin pago, stock bajo, conversaciones sin asignar.

**Criterio de aceptación:** todo KPI muestra su rango y su fuente; sin datos no se inventan cifras;
el panel sigue siendo usable a 360 px.

### 2.2 Catálogo — Parcial · P0

**Objetivo:** crear y mantener productos, categorías, precios e inventario.

- [x] Listado con búsqueda, filtros, estados y acciones masivas.
- [x] Alta/edición de producto, archivar, ajuste de inventario, importar y exportar.
- [x] Taxonomía de categorías (`/catalog/products/taxonomy`).
- [ ] Subida de imágenes desde el panel (hoy solo se aceptan URLs; **falta endpoint**).
- [ ] Editor de variantes con atributos, SKU y stock por variante.
- [ ] Precios con impuestos y precio anterior con validación de margen.
- [ ] Vista previa de la ficha pública y de SEO antes de publicar.
- [ ] Historial de cambios de precio e inventario (auditoría).
- [ ] Confirmación explícita antes de archivar o borrar en masa.

**Criterio de aceptación:** un producto creado en el panel se ve en `/store/products` sin recargar
el mock; errores 422 del servidor se muestran por campo.

### 2.3 Pedidos — Parcial · P0

**Objetivo:** gestionar el ciclo de vida del pedido y la atención posventa.

- [x] Listado con filtros y detalle.
- [x] Cambio de estado con `PATCH /orders/{id}/status`.
- [ ] Filtros guardables por estado, fecha, canal y medio de pago.
- [ ] Cancelación y reembolso con motivo y confirmación.
- [ ] Conciliación de pagos (aprobado, pendiente, rechazado) y reintentos.
- [ ] Guía de envío, transportadora y número de seguimiento.
- [ ] Factura/recibo descargable (requiere definición legal y de contrato).
- [ ] Notas internas y vínculo con la conversación de origen.

**Criterio de aceptación:** ningún cambio de estado se aplica sin confirmación cuando es
irreversible; el detalle conserva el requestId visible ante errores.

### 2.4 Conversaciones — Parcial · P0

**Objetivo:** bandeja de atención con bot y asesores humanos.

- [x] Listado, detalle, mensajes, tomar, asignar, liberar y cerrar.
- [ ] Plantillas de respuesta y respuestas rápidas.
- [ ] Adjuntos con validación de tipo y tamaño (**falta contrato**).
- [ ] Reglas de escalamiento y horarios de atención.
- [ ] Indicadores de primera respuesta, resolución y conversaciones abandonadas.
- [ ] Búsqueda por contacto, etiqueta y estado.

**Criterio de aceptación:** el asesor ve siempre quién tiene la conversación; el bot nunca confirma
ventas ni inventa productos.

### 2.5 Contactos — Parcial · P1

**Objetivo:** base de clientes con consentimiento y privacidad.

- [x] Listado, detalle, edición y solicitud de borrado (`POST /contacts/{id}/erasure`).
- [ ] Segmentos por compra, canal y última interacción.
- [ ] Importar/exportar con validación y deduplicación.
- [ ] Historial de consentimiento y canal preferido.
- [ ] Vista 360: pedidos, conversaciones y valor acumulado.

**Criterio de aceptación:** el borrado elimina o anonimiza según la política y deja constancia; no
se exportan datos sin consentimiento.

### 2.6 Bot de ventas — Parcial · P0

**Objetivo:** configurar el asistente que recomienda y guía la compra.

- [x] Configuración (`GET/PUT /bot-config`) y simulador.
- [x] Canales del bot y mensaje de bienvenida.
- [ ] Versionado de instrucciones y publicación controlada.
- [ ] Límites de seguridad: solo catálogo real, no promesas de precio ni stock.
- [ ] Reglas de derivación a humano y palabras de activación.
- [ ] Pruebas del simulador con casos guardados y resultado esperado.
- [ ] Medición de uso de tokens por tenant (contrato de límites ya existe).

**Criterio de aceptación:** el simulador usa el mismo contrato que producción y nunca confirma una
venta; toda configuración inválida se bloquea con Zod antes de enviar.

### 2.7 Canales e integraciones — Parcial · P0

**Objetivo:** conectar WhatsApp y demás canales, y mantener integraciones sanas.

- [x] Listar canales, conectar por sesión, activar/desactivar.
- [x] Integraciones: sincronizar y desconectar.
- [ ] Confirmación y consecuencias antes de desconectar.
- [ ] Estado de webhooks, última sincronización y errores.
- [ ] Permisos y alcances por integración.
- [ ] Reintento manual con límite y mensaje claro.

**Criterio de aceptación:** desconectar no borra historial; un canal caído se distingue de uno
inactivo por decisión del usuario.

### 2.8 Mi tienda — Parcial · P0

**Objetivo:** configurar la superficie pública: identidad, datos legales, políticas y publicación.

- [x] Datos legales, régimen tributario y RUT obligatorio (`/store-settings`).
- [x] Políticas, enlaces legales, revisión legal y publicación/despublicación.
- [x] Requisitos de publicación calculados por el servidor.
- [x] **Branding y apariencia** (`GET/PUT /api/stores/{store_id}/branding`, servidor de operación
  `/api`):
  colores principal y de acento, tipografía permitida, URL del logo y vista previa aislada en
  tiempo real. El guardado es por `store_id` y los mocks mantienen un estado por tienda.
  Archivos: `src/features/store-settings/components/BrandingSection.tsx`,
  `src/features/store-settings/api/useStoreBranding.ts`, mocks en
  `src/mocks/storeBrandingHandlers.ts`.
- [ ] Subida del logo desde el panel (hoy se usa URL; **falta endpoint**).
- [ ] Advertencia de contraste insuficiente entre color principal y texto (WCAG 2.2 AA).
- [ ] Dominio propio y subdominio (slug ya visible; **falta contrato de dominio**).
- [ ] Métodos de entrega y pago configurables desde el panel (**faltan endpoints**).
- [ ] Vista previa móvil/escritorio y restablecer valores por defecto del tema.
- [ ] Historial de versiones del branding y quién lo cambió.

**Criterio de aceptación:** guardar el branding actualiza la tienda pública sin recargar; un color
inválido no se envía; un usuario `viewer` no puede editar.

### 2.9 Equipo y roles — Parcial · P1

**Objetivo:** invitar, asignar roles y controlar el acceso.

- [x] Miembros, invitaciones, reenvío, revocación, cambio de rol y disponibilidad.
- [ ] Matriz de permisos visible por rol (owner/admin/agent/viewer).
- [ ] Registro de auditoría de cambios de rol e invitaciones.
- [ ] Límite de asientos según plan (entitlements ya existen).
- [ ] Transferencia de propiedad y baja segura del negocio.

**Criterio de aceptación:** el panel oculta acciones no permitidas y el servidor las rechaza igual;
nunca se puede quedar el negocio sin un `owner`.

### 2.10 Plan y facturación — Parcial · P0

**Objetivo:** que el cliente entienda, pague y administre su suscripción.

- [x] Planes, suscripción, entitlements, uso, checkout y portal.
- [x] Cancelar y reactivar al final del periodo.
- [ ] Facturas y comprobantes descargables (**falta contrato**).
- [ ] Método de pago y datos de cobro (el front no captura tarjetas).
- [ ] Reintentos de cobro y aviso de suspensión por impago.
- [ ] Comparador de planes con el ahorro anual calculado por el servidor.
- [ ] Bloqueo por límite de plan explicado con acción de mejora.

**Criterio de aceptación:** el front nunca decide el acceso con el reloj del cliente; toda cifra
monetaria viene del servidor y se formatea en COP sin decimales.

### 2.11 Onboarding — Parcial · P1

**Objetivo:** llevar al negocio nuevo al primer pedido.

- [x] Perfil del negocio, progreso y pasos.
- [ ] Enlaces directos desde cada paso al módulo correspondiente.
- [ ] Guardar y retomar; recordatorios por correo.
- [ ] Medición de abandono por paso.
- [ ] Contenido de ayuda contextual sin promesas comerciales inventadas.

**Criterio de aceptación:** completar un paso actualiza el porcentaje sin recargar; el onboarding no
bloquea módulos ya disponibles.

### 2.12 Cuenta y seguridad — Parcial · P1

**Objetivo:** acceso seguro de la persona, independiente del negocio.

- [x] Contraseña, métodos de acceso y vinculación con Google.
- [ ] Sesiones activas y cierre remoto (**falta contrato**).
- [ ] Verificación en dos pasos.
- [ ] Preferencias de notificaciones.
- [ ] Registro de accesos y cambios sensibles.

**Criterio de aceptación:** el access token vive solo en memoria; cerrar sesión limpia todo estado
local y redirige al acceso.

### 2.13 Salud de la aplicación — Parcial · P2

**Objetivo:** detectar fallos antes que el cliente.

- [x] Pantalla de estado y pruebas de conectividad.
- [ ] Endpoints reales de salud por dependencia (API, base, correo, pagos).
- [ ] Alertas y ventanas de mantenimiento.
- [ ] Enlace al requestId de soporte desde cualquier error.

**Criterio de aceptación:** la pantalla distingue "sin conexión", "servidor caído" y "permiso
insuficiente" sin exponer secretos.

### 2.14 Legal y consentimiento — Parcial · P1

**Objetivo:** cumplir Ley 1480/2011 y protección de datos en Colombia.

- [x] Páginas de términos y privacidad.
- [x] Políticas de la tienda y fecha de revisión legal.
- [ ] Versionado de documentos y registro de aceptación por usuario.
- [ ] Retracto y garantía explicados antes de pagar en la tienda (ya visible en checkout).
- [ ] Canal PQR visible y enlazado desde el pie de la tienda.

**Criterio de aceptación:** los textos legales los aporta la persona; la IA no los redacta ni los
inventa. Sin revisión legal registrada no se publica.

## 3. Requisitos transversales (aplican a todo módulo)

- [ ] **Contrato primero:** todo endpoint nuevo entra en `api/openapi.yaml` y los tipos se regeneran
  con `pnpm gen:api`; nunca se escriben a mano.
- [ ] **Roles:** `owner`/`admin` editan, `agent` opera conversaciones y pedidos, `viewer` solo lee.
  La UI oculta y el servidor rechaza.
- [ ] **Estados:** carga con skeleton de dimensiones finales, vacío con acción, error con requestId
  y reintento, sin conexión y sin permiso.
- [ ] **Formularios:** RHF + Zod, mensajes en español desde i18n, foco en el primer error.
- [ ] **i18n:** ninguna cadena visible literal; `es-CO` es la fuente y `en-US` se mantiene completo.
- [ ] **Accesibilidad:** WCAG 2.2 AA, foco visible, 44 px mínimos, usable a 360 px, `h1` por ruta.
- [ ] **Pruebas:** cada módulo con pruebas de éxito, validación, error y rol restringido sobre MSW.
- [ ] **Mocks:** los handlers respetan el contrato y comparten estado con la tienda pública.
- [ ] **Calidad:** `pnpm typecheck && pnpm lint && pnpm test` en verde antes de cada commit (si
  `pnpm` no está disponible, los mismos binarios con `node`).

## 4. Vacíos de contrato detectados

Estos puntos están en el backlog pero no pueden implementarse sin ampliar `api/openapi.yaml`:

1. Listado de tiendas del tenant y `store_id` activo (`GET /stores`).
2. Subida de imágenes de producto y logo de tienda (hoy solo URLs).
3. Configuración de métodos de entrega y pago de la tienda desde el panel.
4. Dominio propio/subdominio de la tienda.
5. Facturas y métodos de pago de la suscripción.
6. Adjuntos y plantillas en conversaciones.
7. Sesiones activas, 2FA y auditoría de seguridad.
8. Exportación de contactos y registro de consentimiento.
9. Endpoints reales de salud por dependencia.

## 5. Orden sugerido

1. Cerrar P0: catálogo (imágenes/variantes), pedidos (cancelación/conciliación), bot (seguridad),
   canales (salud), mi tienda (logo y contraste), facturación (facturas).
2. Completar P1: métricas comparadas, contactos, equipo, onboarding, seguridad y legal.
3. Dejar P2 para después del primer cliente: salud avanzada y automatizaciones.
