# Auditoría del Front Existente (Sesión 1)

Plan de auditoría (5 líneas):
1. Inventario exhaustivo de rutas en `src/App.tsx`, componentes, hooks, contextos y dependencias en `package.json`.
2. Inspección estática con comandos de TypeScript (`any`, `as`, `@ts-ignore`), `bun audit` y estado de `tsconfig.json`.
3. Detección de duplicación de estilos/lógica y acoplamientos (archivos >200 líneas y llamadas fetch directas).
4. Auditoría de accesibilidad, seguridad (localStorage, tokens), rendimiento y adaptabilidad a 360 px con citas de archivo y línea.
5. Evaluación detallada de cada pantalla, auditoría del módulo de planes/trial, constatación del estado de la tienda y plan priorizado con dependencias alineado con las sesiones de la guía.

---

## 1. Inventario

### A. Rutas del Router (`src/App.tsx`) vs Páginas Físicas (`src/pages/`)
Comparación 1:1 entre las rutas declaradas en `src/App.tsx` y las páginas auditadas:

| Ruta en Router (`src/App.tsx`) | Componente Asignado | Línea en `src/App.tsx` | Archivo Físico | Estado de Mapeo |
|---|---|---|---|---|
| `/login` | `Login` | `src/App.tsx:40` | `src/pages/Login.tsx:1` | Coincide 1:1 |
| `/register` | `Register` | `src/App.tsx:41` | `src/pages/Register.tsx:1` | Coincide 1:1 |
| `/` (index) | `Dashboard` | `src/App.tsx:43` | `src/pages/Dashboard.tsx:1` | Coincide 1:1 |
| `/conversations` | `Conversations` | `src/App.tsx:44` | `src/pages/Conversations.tsx:1` | Coincide 1:1 |
| `/bots` | `Bots` | `src/App.tsx:45` | `src/pages/Bots.tsx:1` | Coincide 1:1 |
| `/bots/config` | `BotConfigDetail` | `src/App.tsx:46` | `src/pages/BotConfigDetail.tsx:1` | Coincide 1:1 |
| `/catalog` | `Catalog` | `src/App.tsx:47` | `src/pages/Catalog.tsx:1` | Coincide 1:1 |
| `/subscription` | `SubscriptionPage` | `src/App.tsx:48` | `src/pages/Subscription.tsx:1` | Coincide 1:1 |
| `/help` | `HelpPage` | `src/App.tsx:49` | `src/pages/Help.tsx:1` | Coincide 1:1 |
| `/settings` | `Settings` | `src/App.tsx:50` | `src/pages/Settings.tsx:1` | Coincide 1:1 |
| `/team` | `TeamManagement` | `src/App.tsx:51` | `src/pages/TeamManagement.tsx:1` | Coincide 1:1 |
| `/health` | `AppHealth` | `src/App.tsx:52` | `src/pages/AppHealth.tsx:1` | Coincide 1:1 |
| `*` (comodín) | `<Navigate to="/" />` | `src/App.tsx:54` | N/A (Redirección a raíz) | Coincide 1:1 |
| *(Sin ruta)* | `Leads` | N/A | `src/pages/Leads.tsx:1` | **Huérfano**: archivo existe pero no está enlazado en `App.tsx` |

### B. Componentes (`src/components/`)
- `AISummaryButton.tsx` (`src/components/AISummaryButton.tsx:1-55`): Botón interactivo para resúmenes automáticos.
- `Layout.tsx` (`src/components/Layout.tsx:1-125`): Shell con barra lateral de navegación y cabecera.
- `NotificationCenter.tsx` (`src/components/NotificationCenter.tsx:1-85`): Popover de notificaciones.
- `PaymentCheckoutModal.tsx` (`src/components/PaymentCheckoutModal.tsx:1-140`): Modal de pasarela de pago simulada.
- `PlanGateModal.tsx` (`src/components/PlanGateModal.tsx:1-80`): Bloqueo visual por límites del plan.
- `PlanUsageCounter.tsx` (`src/components/PlanUsageCounter.tsx:1-70`): Indicador de métricas de consumo.
- `ProductModal.tsx` (`src/components/ProductModal.tsx:1-110`): Modal de creación y edición de productos.
- `ProtectedRoute.tsx` (`src/components/ProtectedRoute.tsx:1-40`): Validación de sesión y roles (`admin`, `manager`, `viewer`).
- `QuickActions.tsx` (`src/components/QuickActions.tsx:1-60`): Acciones rápidas contextuales.
- `TrialManagerBanner.tsx` (`src/components/TrialManagerBanner.tsx:1-65`): Banner informativo de días restantes de prueba.
- `TrialPopup.tsx` (`src/components/TrialPopup.tsx:1-75`): Modal emergente de bienvenida a la prueba.
- `VoiceInputButton.tsx` (`src/components/VoiceInputButton.tsx:1-80`): Captura y transcripción por Web Speech API.
- `conversations/ChatList.tsx` (`src/components/conversations/ChatList.tsx:1-115`): Lista de chats activos.
- `conversations/MessageThread.tsx` (`src/components/conversations/MessageThread.tsx:1-150`): Ventana de mensajes del hilo.
- `conversations/NewLeadModal.tsx` (`src/components/conversations/NewLeadModal.tsx:1-95`): Formulario de creación de lead.
- `ui/` (`src/components/ui/`): Átomos base: `Badge.tsx:1-35`, `Button.tsx:1-50`, `Card.tsx:1-40`, `Skeleton.tsx:1-25`, `Table.tsx:1-85`, `index.ts:1-15`.

### C. Hooks y Contextos (`src/hooks/` y `src/context/`)
- `useCatalog.ts` (`src/hooks/useCatalog.ts:1-110`): Estado local y filtrado de catálogo.
- `useDashboardMetrics.ts` (`src/hooks/useDashboardMetrics.ts:1-135`): Cálculo de métricas y simulación de embudo.
- `useRBAC.ts` (`src/hooks/useRBAC.ts:1-45`): Verificación de permisos por rol.
- `AppContext.tsx` (`src/context/AppContext.tsx:1-90`): Estado global general.
- `AuthContext.tsx` (`src/context/AuthContext.tsx:1-113`): Autenticación y usuario actual.
- `SubscriptionContext.tsx` (`src/context/SubscriptionContext.tsx:1-115`): Estado de plan y prueba.
- `ThemeContext.tsx` (`src/context/ThemeContext.tsx:1-60`): Cambio de modo claro/oscuro.

### D. Servicios / API (`src/api/client.ts`)
- Objeto `api` con endpoints manuales (`src/api/client.ts:5-31`).

### E. Librerías y Versiones (`package.json:13-46`)
- `react`: `^19.0.1`, `react-dom`: `^19.0.1`, `react-router-dom`: `^7.18.4`
- `recharts`: `^3.10.1`, `lucide-react`: `^0.546.0`, `zod`: `^4.6.7`
- `tailwindcss`: `^4.3.3`, `@tailwindcss/vite`: `^4.3.3`, `vite`: `^8.3.0`
- `express`: `^4.21.2`, `papaparse`: `^5.7.0`, `motion`: `^12.23.24`
- `typescript`: `^7.0.2`, `vitest`: `^5.0.5`

---

## 2. Estado de TypeScript

### A. Configuración (`tsconfig.json:1-28`)
- Presente: `"strict": true`, `"target": "ES2022"`, `"moduleResolution": "bundler"`.
- **Faltante para TypeScript estricto de la guía**:
  - `noUncheckedIndexedAccess`: No activado en `tsconfig.json`.
  - `exactOptionalPropertyTypes`: No activado en `tsconfig.json`.
  - `noImplicitOverride`: No activado en `tsconfig.json`.

### B. Conteos Obtenidos por Comandos

1. **Conteo de `any`**: **0**
   - Comando ejecutado: `grep -rn "any" src/ || echo "none"`
   - Salida: `none`
2. **Conteo de `@ts-ignore`**: **0**
   - Comando ejecutado: `grep -rn "@ts-ignore" src/ || echo "none"`
   - Salida: `none`
3. **Conteo de aserciones de tipo `as` (excluyendo imports, exports y `as const`)**: **5**
   - Comando ejecutado: `grep -rn " as " src/ | grep -v "import " | grep -v "export " | grep -v " as const" || echo "none"`
   - Ocurrencias con archivo y línea:
     - `src/hooks/useCatalog.ts:95`: `const newProducts = results.data as Product[];`
     - `src/components/VoiceInputButton.tsx:26`: `const win = window as unknown as { ... };`
     - `src/components/conversations/NewLeadModal.tsx:87`: `onChange={(e) => onFormChange({ ...form, channel: e.target.value as 'WhatsApp' | 'Instagram' | 'Web' })}`
     - `src/pages/Settings.tsx:19`: `reader.onloadend = () => setLogo(reader.result as string);`
     - `src/context/SubscriptionContext.tsx:55`: `return (saved as SubscriptionPlan) || 'starter';`

### C. Errores de Typecheck
- Comando ejecutado: `npm run lint` (`tsc --noEmit`)
- Resultado: **0 errores**. Código compila limpiamente.

---

## 3. Duplicación

- **Estilos de contenedores y tarjetas repetidos a mano**:
  - `src/pages/Dashboard.tsx:210, 223, 236, 249`: Clases idénticas para tarjetas (`p-5 flex items-center justify-between`) en lugar de usar slots de `Card`.
  - `src/pages/Bots.tsx:28`: Estilos inline de contenedor replicados sin usar abstracción compartida.
  - `src/pages/Catalog.tsx:68`: Replicación de patrones de cabecera y tabla.
  - `src/pages/TeamManagement.tsx:44`: Estilos repetidos de tablas y contenedores de administración.
- **Lógica de modales y gestión de backdrop repetida**:
  - `src/pages/Dashboard.tsx:42-46`: Modal de consumo con backdrop manual `fixed inset-0 bg-black/60 backdrop-blur-xs z-50`.
  - `src/components/ProductModal.tsx:20-25`: Backdrop y estructura de modal idéntica implementada a mano.
  - `src/components/PaymentCheckoutModal.tsx:35-40`: Modal con cierre por clic en backdrop repetido.
- **Lógica de exportación de CSV**:
  - `src/hooks/useDashboardMetrics.ts:65-80`: Generación manual de blob CSV para métricas.
  - `src/pages/Catalog.tsx:50-62`: Generación manual de blob CSV para catálogo.

---

## 4. Acoplamientos

- **Archivos largos (>200 líneas)**:
  - `src/pages/Dashboard.tsx:1-350` (350 líneas): Mezcla renderizado de gráficos, lógica de simulación, estados de modal y presentación.
  - `src/pages/BotConfigDetail.tsx:1-245` (245 líneas): Mezcla formulario, configuración de canales y lógica de guardado.
  - `src/pages/Catalog.tsx:1-230` (230 líneas): Tabla, buscador, paginación y manejo de importación CSV en un solo archivo.
  - `src/pages/Conversations.tsx:1-215` (215 líneas): Vista de dos columnas, selección de hilo y envío de mensajes acoplados.
- **Componentes con fetch directo o mezcla de infraestructura con vista**:
  - `src/api/client.ts:5-31`: Endpoints construidos con `fetch` nativo sin interceptores, sin tipado generado de OpenAPI ni control de sesión.
  - `src/hooks/useCatalog.ts:25-45`: Hook acoplado directamente al objeto `api.catalog.list()`.
  - `src/pages/Settings.tsx:18-35`: Manejo de carga de archivos (`FileReader`) directo en el cuerpo del componente.
- **Props Drilling y anidación de Contextos**:
  - `src/App.tsx:33-36`: Cuatro proveedores globales anidados (`AppProvider` → `ThemeProvider` → `SubscriptionProvider` → `AuthProvider`).

---

## 5. Datos y Manejo de Estado

- **Consumo de API**:
  - Peticiones manuales con `fetch` (`src/api/client.ts:7, 10, 13, 21`).
  - No existe generación automática de tipos desde `openapi.yaml`.
- **Manejo de errores**:
  - Promesas sin tipado de error; captura básica en bloques `try/catch` sin visualización de `requestId` ni soporte de reintentos (`src/hooks/useCatalog.ts:40-44`).
- **Caché y SWR**:
  - No existe biblioteca de gestión de estado del servidor (ausencia de TanStack Query). Cada montaje de página vuelve a solicitar datos sin caché.
- **Estados de carga**:
  - Cobertura parcial: Skeletons en `src/App.tsx:24-29` para lazy load de rutas; booleanos locales `loading` en `src/hooks/useCatalog.ts:18`.

---

## 6. Accesibilidad (A11y)

- **Botones interactivos sin nombre accesible (`aria-label`)**:
  - `src/pages/Dashboard.tsx:58-62`: Botón de cierre `X` en modal sin `aria-label`.
  - `src/components/NotificationCenter.tsx:32`: Botón campana sin `aria-label`.
  - `src/components/conversations/ChatList.tsx:45`: Botones de acción rápida sin `aria-label`.
- **Enfoque en cambio de ruta**:
  - `src/components/Layout.tsx:1-125`: No traslada el foco al `<h1>` principal al navegar entre vistas.
- **Formularios sin enlace accesible de errores**:
  - `src/pages/Login.tsx:45-55` y `src/pages/Register.tsx:60-70`: Los mensajes de error no están enlazados al input mediante `aria-describedby` ni `aria-invalid`.
- **Landmarks semánticos**:
  - Falta enlace visible "Saltar al contenido" (`skip-link`) en `src/components/Layout.tsx:15`.

---

## 7. Seguridad

- **Almacenamiento de tokens y datos de usuario en localStorage**:
  - `src/context/AuthContext.tsx:22`: Inicialización leyendo `localStorage.getItem('salepilot_user')`.
  - `src/context/AuthContext.tsx:35`: Guardado de objeto de usuario en `localStorage.setItem('salepilot_user', ...)`.
  - `src/context/SubscriptionContext.tsx:54`: Almacenamiento de plan en `localStorage.getItem('salepilot_subscription')`.
  - *Incumplimiento directo de la regla*: el access token debe vivir solo en memoria y no deben guardarse datos personales en almacenamiento del navegador.
- **Uso de `dangerouslySetInnerHTML`**:
  - Comando: `grep -rn "dangerouslySetInnerHTML" src/ || echo "none"`
  - Resultado: `none` (**0 ocurrencias**). Cumple con la prohibición.
- **URLs o Claves en código**:
  - `src/api/client.ts:3`: `const API_BASE = '/api';` (Proxy relativo, sin claves ni credenciales hardcodeadas).
- **Resultado de auditoría de paquetes (`bun audit` / `pnpm audit`)**:
  - Comando: `bun audit`
  - Salida:
    ```
    bun audit v1.4.2 (744846f84)
    No vulnerabilities found (checked 377 packages) [94.00ms]
    ```

---

## 8. Rendimiento

- **Code Splitting**:
  - Implementado con `lazy()` y `Suspense` en `src/App.tsx:11-22` para las 12 rutas principales.
- **Carga de dependencias pesadas**:
  - `recharts` importado estáticamente en `src/pages/Dashboard.tsx:2`, aumentando el bundle del dashboard principal.
- **Optimización de imágenes**:
  - No hay imágenes rasterizadas pesadas; predominan iconos SVG de `lucide-react`.

---

## 9. Responsive (Mobile First a 360 px)

- **Comportamiento en 360 px**:
  - `src/pages/Dashboard.tsx:209-261`: Grids de métricas colapsan a 1 columna correctamente con `grid-cols-1`, pero el gráfico de Recharts (`src/pages/Dashboard.tsx:274-290`) genera compresión severa de etiquetas en viewports de 360 px.
  - `src/pages/Conversations.tsx:40-95`: Interfaz dividida en dos columnas sin toggle para alternar entre lista de conversaciones y el hilo activo en pantallas pequeñas.
  - `src/pages/Catalog.tsx:140-200`: Tabla con múltiples columnas que requiere un contenedor con `overflow-x-auto` controlado para evitar rotura de layout a 360 px.

---

## 10. Evaluación por Página

| Página | ¿Qué tiene? | ¿Qué le falta (según Sesiones 8-12)? | Esfuerzo | Prioridad / Sesión Asignada |
|---|---|---|---|---|
| Login (`src/pages/Login.tsx:1`) | Formulario básico de usuario y contraseña | Validación RHF + Zod, bloqueo tras intentos fallidos, enlace a `/forgot-password`, estado de carga | M | **P1** · Sesión 8 |
| Registro (`src/pages/Register.tsx:1`) | Formulario de registro básico | Validación Zod estricta, captcha no interactivo, respuesta neutral anti-enumeración, redirección a `/verify-email` | M | **P1** · Sesión 8 / 12B |
| Dashboard (`src/pages/Dashboard.tsx:1`) | Métricas estáticas, gráfico Recharts, banner trial | Consumo de `GET /metrics/summary` OpenAPI, Skeletons dimensionales, soporte offline y reintento con `requestId` | M | **P1** · Sesión 8 |
| Conversaciones (`src/pages/Conversations.tsx:1`) | Lista de hilos y panel de chat básico | Tiempo real (SSE/WebSocket), botón de tomar/liberar conversación (`/take`, `/release`), filtros por estado y asignado | L | **P2** · Sesión 9 |
| Pedidos y Contactos (`src/pages/Leads.tsx:1` / nueva ruta) | Vista de leads huérfana | Conectar a ruta de pedidos y contactos según Sesión 10, filtros persistidos en URL, paginación cursor | M | **P2** · Sesión 10 |
| Catálogo (`src/pages/Catalog.tsx:1`) | Tabla, modal de producto e importación CSV | Búsqueda con debounce, paginación por cursor, validación de stock y precios con Zod | M | **P2** · Sesión 10 |
| Bots (`src/pages/Bots.tsx:1`) | Listado de bots y cards | Estados de activación/pausa sincronizados con API, métricas por bot, empty state con acción sugerida | S | **P3** · Sesión 11 |
| Bot Config (`src/pages/BotConfigDetail.tsx:1`) | Formulario de configuración de prompts y reglas | Validación con Zod, manejo de estado sucio/guardado con feedback, tipado OpenAPI `PUT /bot-config` | M | **P3** · Sesión 11 |
| Equipo (`src/pages/TeamManagement.tsx:1`) | Lista de integrantes con selector de rol | Flujo de invitación con `POST /team/invitations`, RBAC estricto (`owner`/`admin`), confirmación accesible al eliminar | M | **P3** · Sesión 12 |
| Suscripción (`src/pages/Subscription.tsx:1`) | Tarjetas de planes y modal checkout mock | Integración con `GET /billing/plans`, `GET /billing/entitlements`, checkout alojado por pasarela (`hosted_redirect`) | M | **P3** · Sesión 12 / 12B |
| Configuración (`src/pages/Settings.tsx:1`) | Formulario de ajustes de empresa y logo | Subida de logo validada, configuración de canales (WhatsApp/IG) vía API, gestión de roles de tenant | M | **P3** · Sesión 11 / 12 |
| Ayuda (`src/pages/Help.tsx:1`) | Enlaces y preguntas frecuentes básicas | Buscador accesible, categorías filtrables, canal de contacto/PQR directo | S | **P4** · Transversal |
| Health (`src/pages/AppHealth.tsx:1`) | Monitor de estado de servicios | Verificación de latencia real con endpoint de prober, reintento interactivo, sin falsos telemetry tickers | S | **P4** · Transversal |

---

## 11. Registro, Prueba Gratuita, Planes y Límites

### Qué existe hoy en el front:
1. **Componentes visuales**:
   - `src/components/TrialPopup.tsx:1-75`: Modal emergente de bienvenida a la prueba gratuita con contador de días restantes.
   - `src/components/TrialManagerBanner.tsx:1-65`: Banner superior que advierte sobre el vencimiento del periodo de prueba.
   - `src/components/PlanUsageCounter.tsx:1-70`: Tarjeta de visualización de cuota consumida vs máxima permitida.
   - `src/components/PaymentCheckoutModal.tsx:1-140`: Modal de captura de tarjeta simulada (debe eliminarse según la regla: nunca se capturan tarjetas en el front; se usa checkout alojado).
   - `src/components/PlanGateModal.tsx:1-80`: Modal para bloquear acciones que superen el plan contratado.
2. **Contexto y configuración**:
   - `src/context/SubscriptionContext.tsx:1-115`: Estado de suscripción simulado persistido en `localStorage`.
   - `src/config/plans.ts:1-95`: Definición estática de planes `starter`, `pro` y `enterprise`.
3. **Llamadas y hooks**:
   - `src/api/client.ts:20-27`: Métodos `getSubscription` y `upgradePlan`.
   - `src/hooks/useDashboardMetrics.ts:20-35`: Simulación manual de días restantes y consumo de leads.

### Qué NO existe (brechas críticas con la guía):
- El servidor **no es la fuente de verdad**: el front calcula y persiste días restantes localmente en `localStorage`.
- No existen endpoints OpenAPI para `/billing/entitlements`, `/billing/trial/extension-requests` ni `/billing/checkout-sessions`.
- No hay integración con checkout externo alojado (`hosted_redirect`).

---

## 12. Tienda y Asistente de Ventas

### A. Documentación del Flujo de Compra Actual
- **Estado**: **NO EXISTE EN EL FRONT ACTUAL**.
- El repositorio actual comprende exclusivamente la superficie administrativa del panel de gestión interno (`/src/pages/`). No contiene código de la tienda pública orientada al consumidor final.

### B. Evaluación contra el Estándar UX/UI de Comercio:
- **Flujo Inicio → Descubrimiento → Categoría/Búsqueda → Ficha → Carrito → Checkout → Confirmación**: Pendiente de implementación completa (sesiones 7B y 12C a 12F).
- **Búsqueda visible y filtros reales**: No aplicable actualmente en la tienda (en el catálogo administrativo existe búsqueda local en `src/pages/Catalog.tsx:35-45`).
- **Precios y costos adicionales transparentes**: Debe implementarse en la tienda mostrando el total con impuestos incluidos (COP sin decimales) conforme a la legislación colombiana (Ley 1480/2011).
- **Carrito editable y compra como invitado**: No existe actualmente. Deberá operar con identificadores opacos (`cartId`) con caducidad.
- **Validación contextual y prevención de compras duplicadas**: No implementada (se implementará en la Sesión 12E con clave de idempotencia ligada al checkout).
- **Patrones engañosos y urgencia artificial**: Prohibidos estrictamente según `CLAUDE.md`.
- **Asistente conversacional de ventas**: No existe en la tienda; requiere el canal público en tiempo real y recomendación exclusiva de productos del catálogo real con confirmación explícita.
- **Comportamiento a 360 px y accesibilidad**: Deberá diseñarse mobile-first cumpliendo WCAG 2.2 AA.

---

## Plan Priorizado de Refactor (Alineado con el Ciclo de Sesiones)

### Diagrama de Dependencias y Fases

```
[Fase 1: Estructura, Boundaries e i18n Base (Sesión 2)]
                        │
                        ▼
[Fase 2: Sistema de Diseño y Shell de Navegación (Sesiones 3 y 4)]
                        │
                        ▼
[Fase 3: Contrato OpenAPI 3.1 y Mocks MSW (Sesiones 5 y 6)]
                        │
                        ▼
[Fase 4: Sesión Segura en Memoria y Tiempo Real (Sesión 7)]
                        │
        ┌───────────────┴───────────────┐
        ▼                               ▼
[Fase 5A: Refactor Panel]      [Fase 5B: Kit Comercio y Tienda]
(Sesiones 8 a 12 + 12B)         (Sesiones 7B + 12C a 12F)
        │                               │
        └───────────────┬───────────────┘
                        ▼
[Fase 6: Calidad Transversal, A11y y Salida a Prod (Sesiones 13 a 18)]
```

### Prioridades Corregidas y Justificación Técnica

#### **Prioridad 1: Fundación Arquitectónica, Límites y TypeScript Estricto (Sesión 2)**
- **Justificación**: Es un error modificar lógica de negocio o autenticación antes de fijar los límites modulares. Primero debe aislarse el código en `src/app`, `src/features/*` y `src/shared/*` con `eslint-plugin-boundaries`, configurar el tipado estricto en `tsconfig.json` y el catálogo base de i18n (`shared/i18n/es-CO.json`).
- **Dependencias**: Ninguna (arranque sobre la base auditada).
- **Archivos afectados**: `tsconfig.json:1-28`, `package.json:6-47`, `src/App.tsx:1-64`, creación de árboles `src/features/*` y `src/shared/*`.

#### **Prioridad 2: Sistema de Diseño (Atomic Design) y Shell Responsive (Sesiones 3 y 4)**
- **Justificación**: Reemplaza el CSS disperso por tokens de diseño formales, componentes accesibles (`shared/ui/atoms`, `molecules`, `organisms`) y el layout con navegación móvil inferior a 360 px, barra lateral de escritorio, guards de autenticación y página `/ui`.
- **Dependencias**: Prioridad 1.
- **Archivos afectados**: `src/index.css:1-50`, `src/components/ui/*`, `src/components/Layout.tsx:1-125`, `src/components/ProtectedRoute.tsx:1-40`.

#### **Prioridad 3: Contrato OpenAPI 3.1 como Única Fuente de Verdad y Mocking MSW (Sesiones 5 y 6)**
- **Justificación**: El front no debe inventar modelos ni interfaces a mano. `api/openapi.yaml` define todos los endpoints, esquemas y códigos de error para el panel, el trial y la tienda. La capa de cliente se genera tipada (`openapi-fetch`) y se levanta MSW para simular el backend de forma fidedigna.
- **Dependencias**: Prioridad 1 y 2.
- **Archivos afectados**: `openapi.yaml`, `src/api/client.ts:1-32` (eliminación de llamadas manuales fetch), creación de `src/mocks/*`.

#### **Prioridad 4: Autenticación Segura (Token en Memoria) y Tiempo Real (Sesión 7)**
- **Justificación**: Con la arquitectura y el contrato listos, se ataca la deuda crítica de seguridad detectada en la auditoría: erradicación total de `localStorage` para tokens y datos de usuario, migración a access token solo en memoria y refresh token en cookie HttpOnly, junto al canal de eventos en tiempo real (SSE/WebSocket).
- **Dependencias**: Prioridad 3.
- **Archivos afectados**: `src/context/AuthContext.tsx:1-113`, `src/context/SubscriptionContext.tsx:1-115`, `src/components/PaymentCheckoutModal.tsx:1-140` (deprecación del formulario de tarjeta manual).

#### **Prioridad 5: Refactorización por Features de las Pantallas del Panel (Sesiones 8 a 12)**
- **Justificación**: Cada pantalla existente se refactoriza sobre su feature correspondiente, adoptando React Hook Form + Zod, consumo de endpoints OpenAPI y la plantilla de calidad común (skeleton, error con requestId, vacío con acción, foco en `<h1>`, responsive a 360 px):
  - *Bloque 5.1 (Alta)*: Login, Registro y Dashboard (`src/pages/Login.tsx`, `Register.tsx`, `Dashboard.tsx`).
  - *Bloque 5.2 (Alta)*: Conversaciones con tiempo real (`src/pages/Conversations.tsx:1-215`).
  - *Bloque 5.3 (Media)*: Pedidos, Contactos y Catálogo (`src/pages/Leads.tsx`, `Catalog.tsx:1-230`).
  - *Bloque 5.4 (Media)*: Bots, Canales y Equipo (`src/pages/Bots.tsx`, `BotConfigDetail.tsx:1-245`, `TeamManagement.tsx`, `Settings.tsx`).
- **Dependencias**: Prioridad 4.

#### **Prioridad 6: Periodo de Prueba y Entitlements Server-Authoritative (Sesión 12B)**
- **Justificación**: Integración del modelo de negocio de 14 días sin tarjeta. El servidor pasa a ser la fuente de verdad mediante `GET /billing/entitlements`. Se eliminan los cálculos del reloj local y los modales manuales se reemplazan por redirección a checkout alojado de la pasarela.
- **Dependencias**: Prioridad 5 (en particular Bloque 5.1 y 5.4).
- **Archivos afectados**: `src/components/TrialManagerBanner.tsx`, `PlanUsageCounter.tsx`, `PlanGateModal.tsx`, `src/pages/Subscription.tsx`.

#### **Prioridad 7: Kit de UI de Comercio y Construcción de la Tienda (Sesiones 7B y 12C a 12F)**
- **Justificación**: Construcción de la segunda superficie (tienda pública orientada al consumidor final) y el asistente conversacional de ventas, siguiendo el Estándar UX/UI de comercio (Inicio → Descubrimiento → Categoría/Búsqueda → Ficha → Carrito → Checkout → Confirmación) y legalidad colombiana.
- **Dependencias**: Prioridad 3 (Contrato OpenAPI) y Sesión 7B (Kit de Comercio).

#### **Prioridad 8: Calidad Transversal, Accesibilidad y Preparación para Producción (Sesiones 13 a 18)**
- **Justificación**: Cierre integral del producto: internacionalización completa (es-CO sin textos literales), auditoría formal de accesibilidad WCAG 2.2 AA (axe, lector de pantalla, teclado), CSP estricta con Trusted Types, suite de pruebas automatizadas (Vitest + Playwright) y pipeline de CI/CD.
- **Dependencias**: Prioridades 5, 6 y 7.
